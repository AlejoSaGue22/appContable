import { Component, input, Output, EventEmitter } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule, CurrencyPipe, TitleCasePipe } from '@angular/common';
import { GetProductosDetalle } from '@dashboard/interfaces/productos-interface';
import { modalOpen } from '@shared/interfaces/services.interfaces';

@Component({
    selector: 'app-table-productos',
    imports: [CommonModule, RouterLink, CurrencyPipe, TitleCasePipe],
    templateUrl: './table-productos.component.html',
    standalone: true
})
export class TableProductosComponent {

    productosData = input<GetProductosDetalle[]>([]);
    @Output() delete = new EventEmitter<modalOpen>();
    @Output() kardex = new EventEmitter<modalOpen>();
    @Output() toggleStatus = new EventEmitter<string>();

    onDeleteProducto(id: string) {
        this.delete.emit({ open: true, id });
    }

    onKardexProducto(id: string) {
        this.kardex.emit({ open: true, id });
    }

    onToggleStatus(id: string) {
        this.toggleStatus.emit(id);
    }
}
