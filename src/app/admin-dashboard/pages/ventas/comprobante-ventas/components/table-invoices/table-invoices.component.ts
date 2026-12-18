import {
    Component,
    computed,
    input,
    output,
    signal,
    effect,
} from '@angular/core';
import {
    FacturaVenta,
    GetFacturaRequest,
    InvoiceFilters,
    InvoiceStatus,
} from '@dashboard/interfaces/documento-venta-interface';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { PaginationComponent } from '@shared/components/pagination/pagination';
import { CurrencyPipe } from '@angular/common';
import { FinanciadoraVenta } from '@dashboard/interfaces/documento-venta-interface';

@Component({
    selector: 'app-table-invoices',
    imports: [
        RouterLink,
        FormsModule,
        PaginationComponent,
        CurrencyPipe
    ],
    templateUrl: './table-invoices.component.html',
})
export class TableInvoices {
    invoiceData = input.required<GetFacturaRequest[]>();
    loading = input<boolean>(false);
    activeFilters = input<InvoiceFilters>({});
    financiadoras = input<FinanciadoraVenta[]>([]);

    filterChange = output<InvoiceFilters>();
    emitir = output<string>();
    emitirEstandar = output<string>();
    anular = output<string>();
    retry = output<string>();
    delete = output<string>();
    downloadPDF = output<string>();
    downloadXML = output<string>();

    // Filter signals
    clientName = signal<string>('');
    status = signal<string>('');
    tipoFactura = signal<string>('');
    numeroFactura = signal<string>('');
    formaPago = signal<string>('');
    financiadoraId = signal<string>('');
    startDate = signal<string>('');
    endDate = signal<string>('');

    activeFiltersCount = computed(() => {
        let count = 0;
        if (this.clientName()) count++;
        if (this.status()) count++;
        if (this.tipoFactura()) count++;
        if (this.numeroFactura()) count++;
        if (this.formaPago()) count++;
        if (this.financiadoraId()) count++;
        if (this.startDate()) count++;
        if (this.endDate()) count++;
        return count;
    });

    showFilters = signal<boolean>(false);

    constructor() {
        effect(
            () => {
                const filters = this.activeFilters();
                this.clientName.set(filters.clientName ?? '');
                this.status.set(filters.status ?? '');
                this.tipoFactura.set(filters.tipoFactura ?? '');
                this.numeroFactura.set(filters.numeroFactura ?? '');
                this.formaPago.set(filters.formaPago ?? '');
                this.financiadoraId.set(filters.financiadoraId ?? '');
                this.startDate.set(filters.startDate ?? '');
                this.endDate.set(filters.endDate ?? '');

                // Show filters panel if any extended filter is active
                if (
                    filters.status ||
                    filters.clientName ||
                    filters.tipoFactura ||
                    filters.numeroFactura ||
                    filters.formaPago ||
                    filters.financiadoraId ||
                    filters.startDate ||
                    filters.endDate
                ) {
                    this.showFilters.set(true);
                }
            },
            { allowSignalWrites: true },
        );
    }

    toggleFilters(): void {
        this.showFilters.update((v) => !v);
    }

    get invoiceDataArray(): GetFacturaRequest[] {
        const data = this.invoiceData();

        return Array.isArray(data) ? data : [data];
    }

    readonly statuses = [
        { value: '', label: 'Todos los estados' },
        { value: InvoiceStatus.DRAFT, label: 'Borrador' },
        { value: InvoiceStatus.PENDING_DIAN, label: 'Pendiente DIAN' },
        { value: InvoiceStatus.ACCEPTED, label: 'Aceptada' },
        { value: InvoiceStatus.REJECTED, label: 'Rechazada' },
        { value: InvoiceStatus.PAID, label: 'Pagada' },
        { value: InvoiceStatus.CANCELLED, label: 'Anulada' },
        { value: InvoiceStatus.ISSUED, label: 'Emitida' },
        { value: InvoiceStatus.ERROR_ASIENTO, label: 'Error Asiento' },
    ];

    readonly tiposFactura = [
        { value: '', label: 'Todos los tipos' },
        { value: 'ELECTRONICA', label: 'Electrónica' },
        { value: 'ESTANDAR', label: 'Estándar' },
    ];

    readonly formasPago = [
        { value: '', label: 'Todas las formas de pago' },
        { value: 'CONTADO', label: 'Contado' },
        { value: 'CREDITO', label: 'Crédito' },
    ];

    applyFilters(): void {
        const filters: InvoiceFilters = {};

        if (this.clientName()) filters.clientName = this.clientName();
        if (this.status()) filters.status = this.status();
        if (this.tipoFactura()) filters.tipoFactura = this.tipoFactura();
        if (this.numeroFactura()) filters.numeroFactura = this.numeroFactura();
        if (this.formaPago()) filters.formaPago = this.formaPago();
        if (this.financiadoraId()) filters.financiadoraId = this.financiadoraId();
        if (this.startDate()) filters.startDate = this.startDate();
        if (this.endDate()) filters.endDate = this.endDate();

        this.filterChange.emit(filters);
    }

    clearFilters(): void {
        this.clientName.set('');
        this.status.set('');
        this.tipoFactura.set('');
        this.numeroFactura.set('');
        this.formaPago.set('');
        this.financiadoraId.set('');
        this.startDate.set('');
        this.endDate.set('');

        this.filterChange.emit({});
    }

    getStatusClass(status: InvoiceStatus): string {
        const classes: Record<InvoiceStatus, string> = {
            [InvoiceStatus.DRAFT]: 'bg-gray-100 text-gray-800 border-gray-200',
            [InvoiceStatus.PENDING_DIAN]: 'bg-yellow-100 text-yellow-800',
            [InvoiceStatus.ACCEPTED]:
                'bg-green-100 text-green-800 bg-emerald-50 text-emerald-600 border-emerald-100',
            [InvoiceStatus.REJECTED]: 'bg-red-50 text-red-500 border-red-100',
            [InvoiceStatus.PAID]: 'bg-blue-100 text-blue-800',
            [InvoiceStatus.CANCELLED]: 'bg-red-50 text-red-500 border-red-100',
            [InvoiceStatus.ISSUED]: 'bg-blue-100 text-blue-800',
            [InvoiceStatus.ERROR_ASIENTO]: 'bg-red-100 text-red-800 border-red-100',
        };
        return classes[status];
    }

    getStatusLabel(status: InvoiceStatus): string {
        const labels: Record<InvoiceStatus, string> = {
            [InvoiceStatus.DRAFT]: 'Borrador',
            [InvoiceStatus.PENDING_DIAN]: 'Pendiente DIAN',
            [InvoiceStatus.ACCEPTED]: 'Aceptada',
            [InvoiceStatus.REJECTED]: 'Rechazada',
            [InvoiceStatus.PAID]: 'Pagada',
            [InvoiceStatus.CANCELLED]: 'Anulada',
            [InvoiceStatus.ISSUED]: 'Emitida',
            [InvoiceStatus.ERROR_ASIENTO]: 'Error Asiento',
        };
        return labels[status];
    }

    formatDate(date: string | Date): string {
        if (!date) return '—';
        // Evitar que JS reste un día al interpretar YYYY-MM-DD como UTC
        const dateObj =
            typeof date === 'string' && date.includes('-') && !date.includes('T')
                ? new Date(date.replace(/-/g, '\/'))
                : new Date(date);

        return dateObj.toLocaleDateString('es-CO', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    }

    onEmitir(id: string): void {
        this.emitir.emit(id);
    }

    onEmitirEstandar(id: string): void {
        this.emitirEstandar.emit(id);
    }

    onRetry(id: string): void {
        this.retry.emit(id);
    }

    onAnular(id: string): void {
        this.anular.emit(id);
    }

    onDelete(id: string): void {
        this.delete.emit(id);
    }

    onDownloadPDF(id: string): void {
        this.downloadPDF.emit(id);
    }

    onDownloadXML(id: string): void {
        this.downloadXML.emit(id);
    }
}
