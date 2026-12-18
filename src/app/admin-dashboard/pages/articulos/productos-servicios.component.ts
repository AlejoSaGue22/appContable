import { Component, inject, signal } from '@angular/core';
import { HeaderInput, HeaderTitlePageComponent } from '@dashboard/components/header-title-page/header-title-page.component';
import { CardsTotales, NumCardsTotalesComponent } from '@shared/components/num-cards-totales/num-cards-totales.component';
import { rxResource } from '@angular/core/rxjs-interop';
import { LoaderComponent } from "src/app/utils/components/loader/loader.component";
import { PaginationService } from '@shared/components/pagination/pagination.service';
import { firstValueFrom, tap } from 'rxjs';
import { ModalComponents } from "@shared/components/modal.components/modal.components";
import { modalOpen } from '@shared/interfaces/services.interfaces';
import { NotificationService } from '@shared/services/notification.service';
import { PaginationComponent } from '@shared/components/pagination/pagination';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { ProductosService } from '@dashboard/pages/ventas/services/productos.service';
import { TableProductosComponent } from './productos-servicios/components/table-productos/table-productos.component';
import { KardexModalComponent } from './productos-servicios/components/kardex-modal/kardex-modal.component';

@Component({
    selector: 'app-productos-servicios',
    imports: [HeaderTitlePageComponent, TableProductosComponent, KardexModalComponent, LoaderComponent, ModalComponents, PaginationComponent, RouterLink],
    templateUrl: './productos-servicios.component.html',
    standalone: true
})
export class ProductosServiciosComponent {

    headTitleCliente: HeaderInput = {
        title: 'Productos y Servicios',
        slog: 'Administra la información de tus productos y servicios'
    }

    paginationService = inject(PaginationService);
    router = inject(Router);
    route = inject(ActivatedRoute);
    productoServicio = inject(ProductosService);
    notificacionService = inject(NotificationService);
    totalProducto = signal(0);
    articulos = signal<any[]>([]);
    hasLoaded = signal<boolean>(false);
    idProductoToModal = signal<string>('');
    isModalEdit = false;
    isKardexOpen = false;
    kardexArticuloId = signal<string>('');
    kardexArticuloNombre = signal<string>('');
    cardValor = signal<CardsTotales[]>([])
    searchTerm = signal<string>(this.route.snapshot.queryParams['search'] || '');
    appliedSearchTerm = signal<string>(this.route.snapshot.queryParams['search'] || '');
    estadoArticulo = signal<'TODOS' | 'ACTIVO' | 'INACTIVO'>(
        this.route.snapshot.queryParams['estadoArticulo'] === 'ACTIVO' || this.route.snapshot.queryParams['estadoArticulo'] === 'INACTIVO'
            ? this.route.snapshot.queryParams['estadoArticulo']
            : 'TODOS'
    );
    categoriaArticuloId = signal<string>(this.route.snapshot.queryParams['categoriaArticuloId'] || '');

    productorxResource = rxResource({
        request: () => ({
            page: this.paginationService.currentPage(),
            limit: this.paginationService.currentLimit(),
            search: this.appliedSearchTerm(),
            soloActivos: this.estadoArticulo() === 'ACTIVO' ? true : undefined,
            categoriaArticuloId: this.categoriaArticuloId() || undefined
        }),
        loader: ({ request }) => {
            return this.productoServicio.getProductos({
                offset: (request.page - 1) * request.limit,
                limit: request.limit,
                search: request.search,
                soloActivos: request.soloActivos
            }).pipe(
                tap((p) => {
                    this.articulos.set(p.articulos ?? []);
                    this.hasLoaded.set(true);
                    this.totalProducto.set(p.count);
                    const size = Math.ceil(p.count / request.limit);
                    this.paginationService.totalItems.set(p.count);
                    this.paginationService.pageSize.set(size);
                    this.cardValor.set([
                        { title: 'Total Productos y Servicios', valor: this.totalProducto().toString(), percent: '100' },
                        { title: 'Nuevos este Mes', valor: '0', percent: '20' },
                        { title: 'Total Servicios', valor: '0', percent: '20' }
                    ]);
                })
            )
        }
    })

    onSearch(term: string) {
        this.searchTerm.set(term);
    }

    executeSearch() {
        const term = this.searchTerm();
        this.appliedSearchTerm.set(term);
        this.router.navigate([], { queryParams: { search: term || null, page: 1, limit: this.paginationService.currentLimit() }, queryParamsHandling: 'merge' });
    }

    clearSearch() {
        this.searchTerm.set('');
        this.appliedSearchTerm.set('');
        this.router.navigate([], { queryParams: { search: null, page: 1, limit: this.paginationService.currentLimit() }, queryParamsHandling: 'merge' });
    }

    setEstadoArticulo(value: string): void {
        const estado = value === 'ACTIVO' || value === 'INACTIVO' ? value : 'TODOS';
        this.estadoArticulo.set(estado);
        this.router.navigate([], {
            queryParams: { page: 1, estadoArticulo: estado === 'TODOS' ? null : estado },
            queryParamsHandling: 'merge',
        });
    }

    setCategoriaArticulo(value: string): void {
        this.categoriaArticuloId.set(value);
        this.router.navigate([], {
            queryParams: { page: 1, categoriaArticuloId: value || null },
            queryParamsHandling: 'merge',
        });
    }

    toggleArticulo(id: string): void {
        const articulo = this.articulos().find((item) => item.id === id);
        const accion = articulo?.isActive !== false ? 'inactivar' : 'activar';
        if (!window.confirm(`¿Deseas ${accion} este artículo?`)) return;

        this.productoServicio.toggleStatus(id).subscribe({
            next: (articulo) => {
                this.notificacionService.success(
                    articulo.isActive ? 'Artículo activado correctamente' : 'Artículo inactivado correctamente',
                    'Estado actualizado',
                );
                this.productorxResource.reload();
            },
            error: (error) => this.notificacionService.error(
                error?.error?.message || 'No se pudo actualizar el estado del artículo',
                'Error',
            ),
        });
    }

    openModal(event: modalOpen) {
        this.isModalEdit = event.open;
        this.idProductoToModal.set(event.id);
    }

    openKardex(event: modalOpen) {
        const art = this.articulos().find(a => a.id === event.id);
        this.kardexArticuloId.set(event.id);
        this.kardexArticuloNombre.set(art?.nombre || '');
        this.isKardexOpen = event.open;
    }

    onKardexAjustado() {
        this.productorxResource.reload();
    }

    async deleteProducto() {
        const ID = this.idProductoToModal();
        if (!ID) {
            this.notificacionService.error('No se obtuvo el Producto o Servicio', 'Error', 5000);
            return;
        }

        const product = await firstValueFrom(this.productoServicio.deleteProducto(ID));
        this.isModalEdit = false;
        if (product.success == false) {
            this.isModalEdit = false;
            this.notificacionService.error(
                `Hubo un error al eliminar el Producto o Servicio ${product.error.message}`,
                'Error',
                5000
            );
            return;
        }

        this.notificacionService.success('Se ha eliminado el producto correctamente', 'Eliminado!', 3000);
        this.productorxResource.reload();
    }

}
