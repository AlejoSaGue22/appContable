import { Component, computed, input, output, signal, effect, inject } from '@angular/core';
import { RouterLink } from "@angular/router";
import { FormsModule } from '@angular/forms';
import { PaginationComponent } from '@shared/components/pagination/pagination';
import { NotaAjuste, NotaAjusteStatus } from '../../../../../interfaces/notas-ajuste-interface';
import { CurrencyPipe } from '@angular/common';
import { CatalogsStore } from '@dashboard/services/catalogs.store';

export interface NotaFilters {
    tipoFactura?: string;
    estado?: string;
    facturaNumero?: string;
    clienteNombre?: string;
}

@Component({
    selector: 'app-table-notas',
    standalone: true,
    imports: [RouterLink, FormsModule, PaginationComponent, CurrencyPipe],
    templateUrl: './table-notas.component.html',
})
export class TableNotasComponent {

    private catalogs = inject(CatalogsStore);

    notaData = input.required<NotaAjuste[]>();
    loading = input<boolean>(false);
    activeFilters = input<NotaFilters>({});

    // Output events
    filterChange = output<NotaFilters>();
    emitir = output<string>();
    anular = output<string>();
    delete = output<string>();
    downloadPDF = output<string>();
    downloadXML = output<string>();
    sincronizar = output<string>();
    reintentarAsiento = output<string>();


    // Filter signals
    clienteNombre = signal<string>('');
    estado = signal<string>('');
    tipoFactura = signal<string>('');
    facturaNumero = signal<string>('');

    activeFiltersCount = computed(() => {
        let count = 0;
        if (this.clienteNombre()) count++;
        if (this.estado()) count++;
        if (this.tipoFactura()) count++;
        if (this.facturaNumero()) count++;
        return count;
    });

    showFilters = signal<boolean>(false);

    constructor() {
        effect(() => {
            const filters = this.activeFilters();
            this.clienteNombre.set(filters.clienteNombre ?? '');
            this.estado.set(filters.estado ?? '');
            this.tipoFactura.set(filters.tipoFactura ?? '');
            this.facturaNumero.set(filters.facturaNumero ?? '');

            if (filters.estado || filters.tipoFactura || filters.facturaNumero) {
                this.showFilters.set(true);
            }
        }, { allowSignalWrites: true });
    }

    toggleFilters(): void {
        this.showFilters.update(v => !v);
    }

    get notaDataArray(): NotaAjuste[] {
        const data = this.notaData();
        return Array.isArray(data) ? data : [data];
    }

    readonly estados = [
        { value: '', label: 'Todos los estados' },
        { value: NotaAjusteStatus.DRAFT, label: 'Borrador' },
        { value: NotaAjusteStatus.ISSUED, label: 'Emitida' },
        { value: NotaAjusteStatus.SENT, label: 'Enviada' },
        { value: NotaAjusteStatus.ACCEPTED, label: 'Aceptada' },
        { value: NotaAjusteStatus.REJECTED, label: 'Rechazada' },
        { value: NotaAjusteStatus.CANCELLED, label: 'Anulada' },
        { value: NotaAjusteStatus.ERROR_ASIENTO, label: 'Error asiento' }
    ];

    readonly tiposFactura = [
        { value: '', label: 'Todos los tipos' },
        { value: 'ELECTRONICA', label: 'Electrónica' },
        { value: 'ESTANDAR', label: 'Estándar' }
    ];

    applyFilters(): void {
        const filters: NotaFilters = {};
        if (this.clienteNombre()) filters.clienteNombre = this.clienteNombre();
        if (this.estado()) filters.estado = this.estado();
        if (this.tipoFactura()) filters.tipoFactura = this.tipoFactura();
        if (this.facturaNumero()) filters.facturaNumero = this.facturaNumero();
        this.filterChange.emit(filters);
    }

    clearFilters(): void {
        this.clienteNombre.set('');
        this.estado.set('');
        this.tipoFactura.set('');
        this.facturaNumero.set('');
        this.filterChange.emit({});
    }

    getStatusClass(status: NotaAjusteStatus): string {
        const classes: Record<NotaAjusteStatus, string> = {
            [NotaAjusteStatus.DRAFT]: 'bg-gray-100 text-gray-800 border-gray-200',
            [NotaAjusteStatus.ISSUED]: 'bg-teal-100 text-teal-800',
            [NotaAjusteStatus.PROCESSING]: 'bg-blue-100 text-blue-800 animate-pulse',
            [NotaAjusteStatus.SENT]: 'bg-yellow-100 text-yellow-800',
            [NotaAjusteStatus.ACCEPTED]: 'bg-green-100 text-green-800 bg-emerald-50 text-emerald-600 border-emerald-100',
            [NotaAjusteStatus.REJECTED]: 'bg-red-50 text-red-500 border-red-100',
            [NotaAjusteStatus.CANCELLED]: 'bg-gray-500 text-white',
            [NotaAjusteStatus.ERROR_ASIENTO]: 'bg-red-600 text-white'
        };
        return classes[status] || 'bg-gray-100 text-gray-800 border-gray-200';
    }

    getStatusLabel(status: NotaAjusteStatus): string {
        const labels: Record<NotaAjusteStatus, string> = {
            [NotaAjusteStatus.DRAFT]: 'Borrador',
            [NotaAjusteStatus.ISSUED]: 'Emitida',
            [NotaAjusteStatus.PROCESSING]: 'Procesando',
            [NotaAjusteStatus.SENT]: 'Enviada',
            [NotaAjusteStatus.ACCEPTED]: 'Aceptada',
            [NotaAjusteStatus.REJECTED]: 'Rechazada',
            [NotaAjusteStatus.CANCELLED]: 'Anulada',
            [NotaAjusteStatus.ERROR_ASIENTO]: 'Error Asiento'
        };
        return labels[status] || status;
    }

    getConceptoLabel(tipo: string, concepto: string): string {
        const t = (tipo || '').toLowerCase();
        const list = t === 'debito'
            ? this.catalogs.conceptsNotesDebito()
            : t === 'credito'
                ? this.catalogs.conceptsNotesCredito()
                : this.catalogs.conceptsNotes();
        const found = list.find(c => c.codigo === concepto);
        return found ? `${found.codigo} - ${found.nombre}` : (concepto ?? '');
    }

    onEmitir(id: string): void {
        this.emitir.emit(id);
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

    onSincronizar(id: string): void {
        this.sincronizar.emit(id);
    }

    onReintentarAsiento(id: string): void {
        this.reintentarAsiento.emit(id);
    }
}

