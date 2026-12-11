import { Component, inject, signal, computed, effect } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormControl } from '@angular/forms';
import { RegistrarPagoModalComponent, RegistrarPagoModalData } from '../components/modal-registrarpago/modal-registrarpago.component';
import { CxpItem, CxpResumen, PagoHistorial, PaymentStatus, MovimientoItem, MovimientosResponse } from '@dashboard/interfaces/pagos-interface';
import { PagosHttpService } from '../services/pagos.service';
import { ModalComponent } from "@shared/components/modal/modal.component";
import { HeaderTitlePageComponent, HeaderInput } from "@dashboard/components/header-title-page/header-title-page.component";
import { ModalHistorialpagoComponent } from "../components/modal-historialpago/modal-historialpago..component";
import { TarjetasResumenPagos } from "../components/tarjetas-resumen-pagos/tarjetas-resumen-pagos.component";
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { PaginationComponent } from "@shared/components/pagination/pagination";
import { PaginationService } from '@shared/components/pagination/pagination.service';
import { ModalAsientoContableComponent } from '../components/modal-asiento-contable/modal-asiento-contable.component';
import { VolantePagoComponent } from '../components/volante-pago/volante-pago.component';
import { EstadoCuentaComponent } from '../components/estado-cuenta/estado-cuenta.component';
import { TabsComponent, TabItem } from '@shared/components/tabs/tabs.component';
import { AuthService } from 'src/app/auth/services/auth.service';

@Component({
  selector: 'app-cxp',
  standalone: true,
  imports: [CommonModule, RouterLink, ReactiveFormsModule, RegistrarPagoModalComponent, ModalComponent, HeaderTitlePageComponent, ModalHistorialpagoComponent,
    TarjetasResumenPagos, PaginationComponent, ModalAsientoContableComponent, VolantePagoComponent, EstadoCuentaComponent, TabsComponent],
  templateUrl: './cxp.component.html',
})
export class CxpComponent {
  private svc = inject(PagosHttpService);
  private paginationService = inject(PaginationService);
  private authService = inject(AuthService);
  isPermitted = this.authService.canViewFinancials;

  headTitle = signal<HeaderInput>({
    title: 'Cuentas por Pagar',
    slog: 'Facturas de compra a crédito pendientes de pago'
  });

  activeTab = signal<string>('pagos');
  tabItems: TabItem[] = [
    { id: 'pagos', label: 'Pagos Realizados' },
    { id: 'facturas', label: 'Facturas Pendientes' }
  ];

  // ── Tab Facturas ─────────────────────────────────────────────────────
  private rawData = signal<{ items: CxpItem[], resumen: CxpResumen }>({ items: [], resumen: { totalPorPagar: 0, porVencer: 0, vencida: 0, cantidadPorVencer: 0, cantidadVencida: 0 } });
  loading = signal(false);

  filtroNumeroFactura = new FormControl('');
  filtroProveedor = new FormControl('');
  filtroFechaInicio = new FormControl('');
  filtroFechaFin = new FormControl('');
  filtroEstado = new FormControl<PaymentStatus | ''>('');

  resumen = computed(() => this.rawData().resumen);

  itemsFiltrados = computed(() => this.rawData().items);

  // Modal logic
  modalVisible = false;
  modalData: RegistrarPagoModalData | null = null;
  historialVisible = false;
  historialLoading = false;
  historialItem = signal<CxpItem | null>(null);
  historialPagos = signal<PagoHistorial[]>([]);

  // ── Tab Pagos ────────────────────────────────────────────────────────
  pagosData = signal<MovimientosResponse>({
    items: [], resumen: { totalCobros: 0, totalPagos: 0, neto: 0 }, meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
  });
  pagosLoading = signal(false);
  pagosNumeroComprobante = new FormControl('');
  pagosNumeroFactura = new FormControl('');
  pagosTercero = new FormControl('');
  pagosFechaInicio = new FormControl('');
  pagosFechaFin = new FormControl('');

  // ── Modal Asiento ────────────────────────────────────────────────────
  asientoVisible = false;
  asientoPagoId = signal<string | null>(null);

  // ── Volante ──────────────────────────────────────────────────────────
  volanteVisible = false;
  volanteItem = signal<MovimientoItem | null>(null);

  constructor() {
    this.pagosNumeroComprobante.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe(() => {
        if (this.activeTab() === 'pagos') {
          this.cargarPagos();
        }
      });

    effect(() => {
      const tab = this.activeTab();
      const page = this.paginationService.currentPage(); // Read to track page changes

      if (tab === 'pagos') {
        this.cargarPagos();
      } else if (tab === 'facturas') {
        this.cargar();
      }
    }, { allowSignalWrites: true });
  }

  cambiarTab(tab: string): void {
    this.activeTab.set(tab);
  }

  cargar(): void {
    this.loading.set(true);
    const currentEstado = this.filtroEstado.value || undefined;
    this.svc.getCxp({
      paymentStatus: currentEstado,
      facturaNumero: this.filtroNumeroFactura.value?.trim() || undefined,
      terceroNombre: this.filtroProveedor.value?.trim() || undefined,
      fechaInicio: this.filtroFechaInicio.value || undefined,
      fechaFin: this.filtroFechaFin.value || undefined,
      page: this.paginationService.currentPage(),
      limit: this.paginationService.currentLimit(),
    }).subscribe({
      next: res => {
        this.rawData.set({ items: res.items, resumen: res.resumen });
        this.loading.set(false);
        this.paginationService.totalItems.set(res.meta.total);
        this.paginationService.pageSize.set(res.meta.totalPages);
      },
      error: () => this.loading.set(false),
    });
  }

  limpiarFiltrosFacturas(): void {
    this.filtroNumeroFactura.setValue('', { emitEvent: false });
    this.filtroProveedor.setValue('', { emitEvent: false });
    this.filtroFechaInicio.setValue('', { emitEvent: false });
    this.filtroFechaFin.setValue('', { emitEvent: false });
    this.filtroEstado.setValue('', { emitEvent: false });
    this.cargar();
  }

  cargarPagos(): void {
    this.pagosLoading.set(true);
    this.svc.getMovimientos({
      tipo: 'pago,otro_egreso',
      numeroComprobante: this.pagosNumeroComprobante.value?.trim() || undefined,
      numeroFactura: this.pagosNumeroFactura.value?.trim() || undefined,
      terceroNombre: this.pagosTercero.value?.trim() || undefined,
      fechaInicio: this.pagosFechaInicio.value || undefined,
      fechaFin: this.pagosFechaFin.value || undefined,
      page: this.paginationService.currentPage(),
      limit: this.paginationService.currentLimit(),
    }).subscribe({
      next: res => {
        this.pagosData.set(res);
        this.pagosLoading.set(false);
        this.paginationService.totalItems.set(res.meta.total);
        this.paginationService.pageSize.set(res.meta.totalPages);
      },
      error: () => this.pagosLoading.set(false),
    });
  }

  limpiarFiltrosPagos(): void {
    this.pagosNumeroComprobante.setValue('', { emitEvent: false });
    this.pagosNumeroFactura.setValue('', { emitEvent: false });
    this.pagosTercero.setValue('', { emitEvent: false });
    this.pagosFechaInicio.setValue('', { emitEvent: false });
    this.pagosFechaFin.setValue('', { emitEvent: false });
    this.cargarPagos();
  }

  abrirPago(item: CxpItem): void {
    this.modalData = {
      tipo: 'pago', documentoId: item.facturaId,
      numeroDocumento: item.numeroFactura, contraparte: item.proveedorNombre,
      total: item.total, saldoPendiente: item.saldoPendiente,
    };
    this.modalVisible = true;
  }

  abrirHistorial(item: CxpItem): void {
    this.historialItem.set(item);
    this.historialPagos.set([]);
    this.historialVisible = true;
    this.historialLoading = true;
    this.svc.getHistorialPagos(item.facturaId).subscribe({
      next: pagos => { this.historialPagos.set(pagos.data); this.historialLoading = false; },
      error: () => this.historialLoading = false,
    });
  }

  onPagoExitoso(_result: any): void {
    this.modalVisible = false;
    this.modalData = null;
    this.cargar();
    if (this.activeTab() === 'pagos') this.cargarPagos();
  }

  verAsiento(pagoId: string): void {
    this.asientoPagoId.set(pagoId);
    this.asientoVisible = true;
  }

  imprimirVolante(item: MovimientoItem): void {
    this.volanteItem.set(item);
    this.volanteVisible = true;
  }

  etiquetaEstado(status: PaymentStatus): string {
    const labels: Record<string, string> = { pendiente: 'Pendiente', parcial: 'Parcial', pagado: 'Pagado', vencido: 'Vencido' };
    return labels[status] ?? status;
  }

  etiquetaMedio(medio: string): string {
    const labels: Record<string, string> = { caja: 'Caja', banco: 'Banco', transferencia: 'Transferencia', cheque: 'Cheque' };
    return labels[medio] ?? medio;
  }
}
