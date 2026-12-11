import { Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Observable, tap } from 'rxjs';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  HeaderInput,
  HeaderTitlePageComponent,
} from '@dashboard/components/header-title-page/header-title-page.component';
import { LoaderComponent } from '@utils/components/loader/loader.component';
import { ErrorPages } from '@shared/components/error-pages/error-pages.component';
import { ModalComponent } from '@shared/components/modal/modal.component';
import { PaginationService } from '@shared/components/pagination/pagination.service';
import { NotificationService } from '@shared/services/notification.service';
import { avisarAdvertenciasInventario } from '@dashboard/services/inventario.service';
import { LoaderService } from '@utils/services/loader.service';
import { ResponseResult } from '@shared/interfaces/services.interfaces';
import { NotasAjusteService } from '../services/notas-ajuste.service';
import {
  TableNotasComponent,
  NotaFilters,
} from './components/table-notas/table-notas.component';

@Component({
  selector: 'app-notas-ajuste',
  standalone: true,
  imports: [
    LoaderComponent,
    ErrorPages,
    ModalComponent,
    TableNotasComponent,
    RouterLink,
    HeaderTitlePageComponent,
  ],
  templateUrl: './notas-ajuste.component.html',
})
export class NotasAjusteComponent {
  headTitle: HeaderInput = {
    title: 'Notas de Crédito',
    slog: 'Administra las notas de crédito aplicadas a tus facturas',
  };

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  notasService = inject(NotasAjusteService);
  paginationService = inject(PaginationService);
  notificationService = inject(NotificationService);
  loaderService = inject(LoaderService);

  filters = signal<NotaFilters>({});
  notas = signal<any[]>([]);
  hasLoaded = signal(false);
  totalItems = signal(0);
  totalPages = signal(1);

  isDeleteModalVisible = signal(false);
  idToDelete = signal<string>('');

  notasResource = rxResource({
    request: () => ({
      page: this.paginationService.currentPage(),
      limit: this.paginationService.currentLimit(),
      filters: this.filters(),
    }),
    loader: ({ request }) =>
      this.notasService
        .getNotasAjuste({
          page: request.page,
          limit: request.limit,
          ...request.filters,
        })
        .pipe(
          tap((res) => {
            this.notas.set(res.data ?? []);
            this.hasLoaded.set(true);
            const size = res.meta?.totalPages ? res.meta.totalPages : 1;
            this.paginationService.totalItems.set(res.meta?.total ?? 0);
            this.paginationService.pageSize.set(size);
          }),
        ),
  });

  onFilterChange(filters: NotaFilters): void {
    this.filters.set(filters);
    this.router.navigate([], {
      relativeTo: this.route,
      // `tipo` legacy se elimina de la URL (el módulo ahora filtra por tipoFactura y pinea tipo=credito)
      queryParams: { ...filters, page: 1, tipo: null },
      queryParamsHandling: 'merge',
    });
  }

  onPageChange(page: number): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page },
      queryParamsHandling: 'merge',
    });
  }

  onEmitir(id: string): void {
    this.loaderService.show('Emitiendo nota a la DIAN...');
    this.notasService.emitirNotaAjuste(id).subscribe({
      next: (res: ResponseResult) => {
        this.loaderService.hide();
        if (res.success) {
          this.notificationService.success('Nota emitida con éxito', 'Éxito');
          avisarAdvertenciasInventario(this.notificationService, res.data);
          this.notasResource.reload();
        } else {
          const message = Array.isArray(res.message)
            ? res.message.join(', ')
            : res.message;
          this.notificationService.error(
            message || 'Error desconocido',
            'Error al emitir',
          );
        }
      },
      error: () => this.loaderService.hide(),
    });
  }

  confirmDelete(id: string): void {
    this.idToDelete.set(id);
    this.isDeleteModalVisible.set(true);
  }

  onDelete(): void {
    this.loaderService.show('Eliminando nota...');
    this.notasService.removeNotaAjuste(this.idToDelete()).subscribe({
      next: (res: ResponseResult) => {
        this.loaderService.hide();
        this.isDeleteModalVisible.set(false);
        if (res.success) {
          this.notificationService.success('Nota eliminada con éxito', 'Éxito');
          this.notasResource.reload();
        } else {
          const message = Array.isArray(res.message)
            ? res.message.join(', ')
            : res.message;
          this.notificationService.error(
            message || 'Error desconocido',
            'Error al eliminar',
          );
        }
      },
      error: () => this.loaderService.hide(),
    });
  }

  onDownloadPDF(id: string): void {
    this.handleDownloadBlob(
      this.notasService.downloadPDF(id),
      `nota-${id}.pdf`,
      'Preparando descarga de PDF...',
      'PDF descargado con éxito',
      'Error al descargar PDF',
    );
  }

  onDownloadXML(id: string): void {
    this.handleDownloadBlob(
      this.notasService.downloadXML(id),
      `nota-${id}.xml`,
      'Preparando descarga de XML...',
      'XML descargado con éxito',
      'Error al descargar XML',
    );
  }

  private handleDownloadBlob(
    observable: Observable<Blob>,
    filename: string,
    loadingMessage: string,
    successMessage: string,
    errorTitle: string,
  ): void {
    this.loaderService.show(loadingMessage);
    observable.subscribe({
      next: async (blob) => {
        if (blob.type === 'application/json') {
          try {
            const text = await blob.text();
            const json = JSON.parse(text);
            this.loaderService.hide();
            const message = Array.isArray(json.message)
              ? json.message.join(', ')
              : json.message;
            this.notificationService.error(
              message || 'Error al descargar el archivo',
              errorTitle,
            );
            return;
          } catch {
            // Continuar si falla el parseo
          }
        }
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        window.URL.revokeObjectURL(url);
        this.loaderService.hide();
        this.notificationService.success(successMessage, 'Éxito');
      },
      error: async (err) => {
        this.loaderService.hide();
        let message = 'Error al descargar el archivo';
        if (err?.error instanceof Blob) {
          try {
            const text = await err.error.text();
            const json = JSON.parse(text);
            message = Array.isArray(json.message)
              ? json.message.join(', ')
              : json.message || message;
          } catch {
            // fall through
          }
        } else if (err?.message) {
          message = err.message;
        }
        this.notificationService.error(message, errorTitle);
      },
    });
  }

  onSincronizar(id: string): void {
    this.loaderService.show('Sincronizando con la DIAN...');
    this.notasService.sincronizarNotaAjuste(id).subscribe({
      next: (res: ResponseResult) => {
        this.loaderService.hide();
        if (res.success) {
          this.notificationService.success(
            'Estado sincronizado con éxito',
            'Éxito',
          );
          avisarAdvertenciasInventario(this.notificationService, res.data);
          this.notasResource.reload();
        } else {
          const message = Array.isArray(res.message)
            ? res.message.join(', ')
            : res.message;
          this.notificationService.error(
            message || 'Error desconocido',
            'Error al sincronizar',
          );
        }
      },
      error: () => this.loaderService.hide(),
    });
  }

  onReintentarAsiento(id: string): void {
    this.loaderService.show('Generando asiento contable...');
    this.notasService.reintentarAsiento(id).subscribe({
      next: (res: ResponseResult) => {
        this.loaderService.hide();
        if (res.success) {
          this.notificationService.success(
            'Asiento generado con éxito',
            'Éxito',
          );
          this.notasResource.reload();
        } else {
          const message = Array.isArray(res.message)
            ? res.message.join(', ')
            : res.message;
          this.notificationService.error(
            message || 'Error desconocido',
            'Error al generar asiento',
          );
        }
      },
      error: () => this.loaderService.hide(),
    });
  }
}
