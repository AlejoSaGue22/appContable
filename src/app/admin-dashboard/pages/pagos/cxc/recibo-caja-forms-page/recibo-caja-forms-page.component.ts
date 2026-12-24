import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, FormArray } from '@angular/forms';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, map, of, switchMap } from 'rxjs';
import { ClientesService } from '../../../ventas/services/clientes.service';
import { PagosHttpService } from '../../services/pagos.service';
import { CuentasContablesService } from '@dashboard/pages/contabilidad/services/cuentas-contables.service';
import { ImpuestosService } from '@dashboard/pages/administracion/configuraciones/pages/impuestos/services/impuestos.service';
import { ClientesInterfaceResponse } from '@dashboard/interfaces/clientes-interface';
import { CuentaBancaria } from '@dashboard/interfaces/pagos-interface';
import { GetCuentasContables } from '@dashboard/pages/contabilidad/interfaces/cuentas-contables.interface';
import { HeaderTitlePageComponent, HeaderInput } from '@dashboard/components/header-title-page/header-title-page.component';
import { ListGroupDropdownComponent } from '@shared/components/list-group-dropdown/list-group-dropdown.component';
import { CatalogsStore } from '@dashboard/services/catalogs.store';
import { NotificationService } from '@shared/services/notification.service';
import { CurrencyFormatDirective } from '@shared/directives/currency-format.directive';

@Component({
  selector: 'app-recibo-caja-forms-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    HeaderTitlePageComponent,
    ListGroupDropdownComponent,
    CurrencyFormatDirective,
  ],
  templateUrl: './recibo-caja-forms-page.component.html',
  styleUrls: []
})
export class ReciboCajaFormsPageComponent implements OnInit {
  private fb = inject(FormBuilder);
  private destroyRef = inject(DestroyRef);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private notificationService = inject(NotificationService);
  private clientesService = inject(ClientesService);
  private pagosService = inject(PagosHttpService);
  private cuentasService = inject(CuentasContablesService);
  private impuestosService = inject(ImpuestosService);
  public catalogsStore = inject(CatalogsStore);
  private clienteSearchTerms = new Subject<string>();
  private hasClienteSearchStarted = false;

  headTitle = signal<HeaderInput>({
    title: 'Nuevo Recibo de Caja',
    slog: 'Registrar abonos a facturas de clientes o ingresos por otros conceptos directos',
  });

  form!: FormGroup;
  modoCobro = signal<'factura' | 'otros'>('factura');
  loading = signal(false);
  submitting = signal(false);

  // Catálogos
  clientes = signal<any[]>([]);
  cuentasBancarias = signal<CuentaBancaria[]>([]);
  cuentasContables = signal<GetCuentasContables[]>([]);
  impuestos = signal<any[]>([]);

  // Search input value
  clienteSearch = signal<string>('');
  searchingClientes = signal<boolean>(false);

  // Facturas pendientes de cobro para el cliente seleccionado
  facturasPendientes = signal<any[]>([]);
  facturasLoading = signal(false);

  get mostrarBanco(): boolean {
    const metodoId = this.form?.get('metodoPagoId')?.value;
    const metodo = this.catalogsStore.paymentMethods().find(m => m.id == metodoId);
    return metodo ? metodo.codigo !== '10' : true;
  }

  ngOnInit(): void {
    this.initForm();

    this.clienteSearchTerms
      .pipe(
        debounceTime(300),
        switchMap((search) =>
          this.clientesService.getClientes({
            limit: 10,
            offset: 0,
            search: search || undefined,
          }).pipe(
            map((res: any) => this.mapClientes(res.clientes || [])),
            catchError(() => {
              this.notificationService.error('Error al buscar clientes', 'Error');
              return of([]);
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((clientes) => {
        this.clientes.set(clientes);
        this.searchingClientes.set(false);
      });

    this.cargarCatalogos();

    // Reaccionar al cambio de cliente para cargar facturas
    this.form.get('terceroId')?.valueChanges.subscribe(clienteId => {
      if (clienteId && this.modoCobro() === 'factura') {
        this.cargarFacturasPendientes(clienteId);
      } else {
        this.facturasPendientes.set([]);
      }
    });

    // Reaccionar a cambios en medio de pago para requerir banco
    this.form.get('metodoPagoId')?.valueChanges.subscribe(metodoId => {
      const bancoCtrl = this.form.get('cuentaBancariaId');
      const metodo = this.catalogsStore.paymentMethods().find(m => m.id == metodoId);
      if (metodo && metodo.codigo === '10') {
        bancoCtrl?.clearValidators();
        bancoCtrl?.setValue('');
      } else {
        bancoCtrl?.setValidators([Validators.required]);
      }
      bancoCtrl?.updateValueAndValidity();
    });
  }

  private initForm(): void {
    this.form = this.fb.group({
      terceroId: ['', [Validators.required]],
      clienteSearch: [''],
      fecha: [new Date().toISOString().substring(0, 10), [Validators.required]],
      metodoPagoId: ['', [Validators.required]],
      cuentaBancariaId: ['', [Validators.required]],
      referencia: [''],
      notas: [''],
      // Option 1: Detalles facturas
      detalles: this.fb.array([]),
      // Option 2: Detalles conceptos
      conceptos: this.fb.array([])
    });
  }

  get detallesFormArray(): FormArray {
    return this.form.get('detalles') as FormArray;
  }

  get conceptosFormArray(): FormArray {
    return this.form.get('conceptos') as FormArray;
  }

  private mapClientes(list: any[]): any[] {
    return list.map((c: any) => {
      const name = c.razonSocial?.trim() ? c.razonSocial : `${c.nombre || ''} ${c.apellido || ''}`.trim();
      return {
        ...c,
        nombreDisplay: name,
      };
    });
  }

  onClienteSearchChange(search: string): void {
    this.hasClienteSearchStarted = true;
    this.form.patchValue({
      terceroId: '',
      clienteSearch: '',
    }, { emitEvent: false });
    this.clienteSearch.set('');
    this.facturasPendientes.set([]);
    while (this.detallesFormArray.length) this.detallesFormArray.removeAt(0);
    this.searchingClientes.set(true);
    this.clientes.set([]);
    this.clienteSearchTerms.next(search.trim());
  }

  onClienteSeleccionado(cliente: any): void {
    this.form.patchValue({
      terceroId: cliente.id,
      clienteSearch: cliente.nombreDisplay
    });
    this.clienteSearch.set(cliente.nombreDisplay);
  }

  cambiarModo(modo: 'factura' | 'otros'): void {
    this.modoCobro.set(modo);
    // Limpiar arrays
    while (this.detallesFormArray.length) this.detallesFormArray.removeAt(0);
    while (this.conceptosFormArray.length) this.conceptosFormArray.removeAt(0);

    const clienteCtrl = this.form.get('terceroId');
    if (modo === 'otros') {
      clienteCtrl?.clearValidators(); // Opcional para otros ingresos
      this.agregarConceptoLinea();
    } else {
      clienteCtrl?.setValidators([Validators.required]);
      const clienteId = clienteCtrl?.value;
      if (clienteId) {
        this.cargarFacturasPendientes(clienteId);
      }
    }
    clienteCtrl?.updateValueAndValidity();
  }

  cargarCatalogos(): void {
    this.loading.set(true);
    this.clientesService.getClientes({ limit: 10, offset: 0 }).subscribe((res: any) => {
      if (!this.hasClienteSearchStarted) {
        this.clientes.set(this.mapClientes(res.clientes || []));
      }
    });

    // 2. Cuentas Bancarias
    this.pagosService.getCuentasBancarias().subscribe(res => {
      this.cuentasBancarias.set(res);
      if (res.length > 0) {
        this.form.get('cuentaBancariaId')?.setValue(res[0].id);
      }
    });

    // 3. Cuentas Contables (filtrar auxiliares que aceptan movimiento)
    this.cuentasService.getCuentasContables().subscribe(res => {
      this.cuentasContables.set(res.filter(c => c.aceptaMovimiento && c.isActive));
    });

    // 4. Impuestos
    this.impuestosService.getAll(1, 100).subscribe((res: any) => {
      this.impuestos.set(res.data || []);
    });

    this.loading.set(false);
  }

  cargarFacturasPendientes(clienteId: string): void {
    this.facturasLoading.set(true);
    while (this.detallesFormArray.length) this.detallesFormArray.removeAt(0);

    this.pagosService.getFacturasPendientesCliente(clienteId).subscribe({
      next: (facts: any[]) => {
        this.facturasPendientes.set(facts);
        // Crear un control por cada factura
        facts.forEach((f: any) => {
          this.detallesFormArray.push(this.fb.group({
            facturaId: [f.id],
            comprobante: [f.comprobante_completo],
            total: [f.total],
            saldoPendiente: [f.saldoPendiente],
            monto: [0],
            seleccionada: [false]
          }));
        });
        this.facturasLoading.set(false);
      },
      error: () => this.facturasLoading.set(false)
    });
  }

  // Métodos para Option 1: Cobro a facturas
  toggleFacturaSeleccion(index: number): void {
    const group = this.detallesFormArray.at(index);
    const seleccionada = group.get('seleccionada')?.value;
    const montoCtrl = group.get('monto');
    const saldo = group.get('saldoPendiente')?.value;

    if (seleccionada) {
      montoCtrl?.setValue(saldo);
    } else {
      montoCtrl?.setValue(0);
    }
  }

  sumarTotalAbonos(): number {
    let sum = 0;
    this.detallesFormArray.controls.forEach(c => {
      if (c.get('seleccionada')?.value) {
        sum += Number(c.get('monto')?.value || 0);
      }
    });
    return sum;
  }

  // Métodos para Option 2: Otros Conceptos
  agregarConceptoLinea(): void {
    const group = this.fb.group({
      cuentaContableId: ['', [Validators.required]],
      concepto: ['', [Validators.required]],
      cantidad: [1, [Validators.required, Validators.min(1)]],
      valorUnitario: [0, [Validators.required, Validators.min(0)]],
      impuestoId: [''],
      impuestoPorcentaje: [0],
      total: [{ value: 0, disabled: true }]
    });

    // Escuchar cambios para recalcular total de línea
    group.valueChanges.subscribe(() => {
      this.calcularLineaTotal(group);
    });

    this.conceptosFormArray.push(group);
  }

  eliminarConceptoLinea(index: number): void {
    if (this.conceptosFormArray.length > 1) {
      this.conceptosFormArray.removeAt(index);
    }
  }

  getCuentaContableDisplay(index: number): string {
    const group = this.conceptosFormArray.at(index);
    const id = group.get('cuentaContableId')?.value;
    if (!id) return '';
    const account = this.cuentasContables().find((c) => c.id === id);
    return account ? `${account.codigo} - ${account.nombre}` : '';
  }

  onCuentaSelect(account: any, index: number): void {
    const group = this.conceptosFormArray.at(index);
    group.patchValue({ cuentaContableId: account.id });
  }

  onImpuestoCambio(index: number): void {
    const group = this.conceptosFormArray.at(index);
    const impId = group.get('impuestoId')?.value;
    if (impId) {
      const imp = this.impuestos().find(i => i.id === impId);
      group.get('impuestoPorcentaje')?.setValue(imp ? Number(imp.tarifa) : 0);
    } else {
      group.get('impuestoPorcentaje')?.setValue(0);
    }
  }

  calcularLineaTotal(group: FormGroup): void {
    const cant = Number(group.get('cantidad')?.value || 0);
    const valor = Number(group.get('valorUnitario')?.value || 0);
    const porc = Number(group.get('impuestoPorcentaje')?.value || 0);

    const base = cant * valor;
    const iva = base * (porc / 100);
    const total = base + iva;

    group.get('total')?.setValue(total, { emitEvent: false });
  }

  sumarTotalOtros(): number {
    let sum = 0;
    this.conceptosFormArray.controls.forEach(c => {
      const totalVal = c.get('total')?.value || 0;
      sum += Number(totalVal);
    });
    return sum;
  }

  get totalGeneral(): number {
    return this.modoCobro() === 'factura' ? this.sumarTotalAbonos() : this.sumarTotalOtros();
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);

    const formVal = this.form.getRawValue();
    const metodo = this.catalogsStore.paymentMethods().find(m => m.id == formVal.metodoPagoId);
    const isCaja = metodo?.codigo === '10';

    if (this.modoCobro() === 'factura') {
      const itemsAbonar = formVal.detalles.filter((d: any) => d.seleccionada && d.monto > 0);
      if (itemsAbonar.length === 0) {
        this.notificationService.error('Debe seleccionar al menos una factura y especificar un monto mayor a cero para abonar.', 'Campos Requeridos');
        this.submitting.set(false);
        return;
      }

      const payload = {
        terceroId: formVal.terceroId,
        fecha: formVal.fecha,
        metodoPagoId: Number(formVal.metodoPagoId),
        cuentaBancariaId: isCaja ? null : formVal.cuentaBancariaId,
        referencia: formVal.referencia,
        notas: formVal.notas,
        detalles: itemsAbonar.map((item: any) => ({
          facturaId: item.facturaId,
          monto: Number(item.monto)
        }))
      };

      this.pagosService.registrarCobroMultiple(payload).subscribe({
        next: () => {
          this.submitting.set(false);
          this.router.navigate(['/panel/pagos/cxc']);
        },
        error: (err: any) => {
          this.submitting.set(false);
          this.notificationService.error(err.error?.message || 'Ocurrió un error al registrar el recibo de caja.', 'Error');
        }
      });

    } else {
      // Otros conceptos
      if (formVal.conceptos.length === 0) {
        this.notificationService.error('Debe agregar al menos una línea de concepto.', 'Campos Requeridos');
        this.submitting.set(false);
        return;
      }

      const payload = {
        terceroId: formVal.terceroId || null,
        fecha: formVal.fecha,
        metodoPagoId: Number(formVal.metodoPagoId),
        cuentaBancariaId: isCaja ? null : formVal.cuentaBancariaId,
        referencia: formVal.referencia,
        notas: formVal.notas,
        conceptos: formVal.conceptos.map((c: any) => ({
          cuentaContableId: c.cuentaContableId,
          concepto: c.concepto,
          cantidad: Number(c.cantidad),
          valorUnitario: Number(c.valorUnitario),
          impuestoId: c.impuestoId || null,
          impuestoPorcentaje: Number(c.impuestoPorcentaje || 0)
        }))
      };

      this.pagosService.registrarOtrosIngresos(payload).subscribe({
        next: () => {
          this.submitting.set(false);
          this.router.navigate(['/panel/pagos/cxc']);
        },
        error: (err: any) => {
          this.submitting.set(false);
          this.notificationService.error(err.error?.message || 'Ocurrió un error al registrar otros ingresos.', 'Error');
        }
      });
    }
  }
}
