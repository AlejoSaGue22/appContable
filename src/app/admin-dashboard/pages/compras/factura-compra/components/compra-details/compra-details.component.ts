import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component, signal, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormaPago } from '@dashboard/interfaces/documento-venta-interface';
import { FacturaCompraResponse } from '@dashboard/interfaces/factura-compra-interface';
import { FacturaNotasResumen } from '@dashboard/interfaces/documento-venta-interface';
import { PagoHistorial, PaymentStatus } from '@dashboard/interfaces/pagos-interface';
import { FacturaCompraService } from '@dashboard/pages/compras/services/factura-compra.service';
import { RegistrarPagoModalData } from '@dashboard/pages/pagos/components/modal-registrarpago/modal-registrarpago.component';
import { PagosHttpService } from '@dashboard/pages/pagos/services/pagos.service';
import { AsientosHttpService } from '@dashboard/services/asientos-http.service';
import { NotificationService } from '@shared/services/notification.service';
import { PrintService } from '@shared/services/print.service';

@Component({
    selector: 'app-compra-details',
    imports: [CommonModule, RouterLink, CurrencyPipe],
    templateUrl: './compra-details.component.html',
    standalone: true
})
export class CompraDetailsComponent implements OnInit {
    compra = signal<FacturaCompraResponse | null>(null);
    loading = signal(true);
    error = signal<string | null>(null);

    // ── Datos contables ───────────────────────────────────────────────
    asientos: any[] = [];
    pagos: PagoHistorial[] = [];
    loadingAsientos = false;
    notasResumen = signal<FacturaNotasResumen | null>(null);

    // ── Modal de pago ─────────────────────────────────────────────────
    modalPagoVisible = false;
    modalPagoData: RegistrarPagoModalData | null = null;

    constructor(
        private facturasService: FacturaCompraService,
        private route: ActivatedRoute,
        private router: Router,
        private asientosService: AsientosHttpService,
        private pagosService: PagosHttpService,
        private notificationService: NotificationService,
        private printService: PrintService
    ) { }

    ngOnInit(): void {
        const id = this.route.snapshot.params['id'];
        if (id) {
            this.loadCompra(id);
        } else {
            this.error.set('ID de compra no encontrado');
            this.loading.set(false);
        }
    }

    loadCompra(id: string): void {
        this.loading.set(true);
        this.error.set(null);

        this.facturasService.getFacturaCompraById(id).subscribe((response) => {
            this.loading.set(false)
            if (!response.success) {
                this.error.set(response.error.message || 'Error al cargar la factura de compra');
                return;
            }

            this.compra.set(response.data.data[0]);
            this.cargarDatosContables();
        })
    }

    // ── Carga asientos contables y pagos ──────────────────────────────
    cargarDatosContables(): void {
        const c = this.compra();
        if (!c) return;

        // Asientos generados para esta compra (por referencia del número)
        this.loadingAsientos = true;
        this.asientosService.getByReferencia(c.numero).subscribe({
            next: a => { this.asientos = a; this.loadingAsientos = false; },
            error: () => { this.loadingAsientos = false; },
        });

        // Historial de pagos al proveedor (solo si es crédito)
        if (c.formaPago === FormaPago.CREDITO) {
            this.pagosService.getHistorialPagos(c.id).subscribe({
                next: p => { this.pagos = p.data; },
            });
        }

        // Resumen de notas crédito/débito aplicadas (Fase 1: lectura)
        this.facturasService.getNotasResumen(c.id).subscribe({
            next: r => { this.notasResumen.set(r.data ?? null); },
            error: () => { this.notasResumen.set(null); },
        });
    }

    reintentarAsiento(): void {
        this.loading.set(true);
        this.facturasService.retryAsiento(this.compra()!.id).subscribe({
            next: () => {
                this.loadCompra(this.compra()!.id);
                this.loading.set(false);
            },
            error: (error) => {
                this.notificationService.error(error.message || 'Ocurrio un error al reintentar asiento', 'Error');
                this.loading.set(false);
            }
        });
    }

    getPaymentStatusLabel(status: PaymentStatus | null | undefined): string {
        const map: Record<string, string> = {
            pendiente: 'Pendiente de pago',
            parcial: 'Pago parcial',
            pagado: 'Pagado',
            vencido: 'Vencido',
        };
        return status ? (map[status] ?? status) : '—';
    }

    getTipoAsientoLabel(tipo: string): string {
        const map: Record<string, string> = {
            GASTO: 'Registro de Compra',
            PAGO_PROVEEDOR: 'Pago a Proveedor',
            ANULACION_FACTURA_COMPRA: 'Anulación de Compra',
            CRUCE_ANTICIPO: 'Cruce de Anticipo',
            ANULACION_COMPROBANTE: 'Anulación Cruce de Anticipo',
            ANULACION_CRUCE_ANTICIPO: 'Anulación Cruce de Anticipo',
        };
        return map[tipo] ?? tipo;
    }

    getEstadoClass(estado: string): string {
        const map: Record<string, string> = {
            registrado: 'bg-blue-100 text-blue-800 border-blue-200',
            pagado: 'bg-green-100 text-green-800 border-green-200',
            borrador: 'bg-gray-100 text-gray-600 border-gray-200',
            anulado: 'bg-red-100 text-red-800 border-red-200',
            error_asiento: 'bg-amber-100 text-amber-800 border-amber-200',
        };
        return map[estado] ?? 'bg-gray-100 text-gray-600 border-gray-200';
    }

    print(): void {
        window.print();
    }

    printPurchaseInvoice(): void {
        const c = this.compra();
        if (c) this.printService.printPurchaseInvoice(c);
    }

    printAsiento(): void {
        const c = this.compra();
        if (c && this.asientos.length > 0) {
            const tercero = c.proveedor ? `${c.proveedor.razonSocial || c.proveedor.nombre + ' ' + c.proveedor.apellido} - ${c.proveedor.identificacion}` : '—';
            this.printService.printAsientoContable(this.asientos, c.numero, tercero);
        }
    }

    clonarFactura(): void {
        const c = this.compra();
        if (!c) return;
        this.router.navigate(['/panel/compras/purchases/new'], {
            queryParams: { cloneFrom: c.id },
        });
    }

    formatDate(date: string | Date): string {
        if (!date) return '—';
        // Evitar que JS reste un día al interpretar YYYY-MM-DD como UTC
        const dateObj = typeof date === 'string' && date.includes('-') && !date.includes('T')
            ? new Date(date.replace(/-/g, '\/'))
            : new Date(date);

        return dateObj.toLocaleDateString('es-CO', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    }
}
