import { ComprobanteVentaResponse, FacturaNotasResumenResponse, FacturaVenta, FinanciadoraVenta, InvoiceFilters } from './../../../interfaces/documento-venta-interface';
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Options, ResponseResult } from '@shared/interfaces/services.interfaces';
import { catchError, delay, map, Observable, of } from 'rxjs';
import { environment } from 'src/app/environments/environment';

const baseUrl = environment.apiUrl;

@Injectable({
  providedIn: 'root'
})
export class ComprobantesVentasService {

  private http = inject(HttpClient);

  getComprobanteVentas(options: Options & InvoiceFilters): Observable<ComprobanteVentaResponse> {
    const { limit = 10, page = 1, status, noStatus, type, clientName, formaPago, financiadoraId, startDate, endDate, tipoFactura, numeroFactura, search } = options;

    const params: any = { limit, page };

    if (status) params.status = status;
    if (noStatus) params.noStatus = noStatus;
    if (type) params.type = type;
    if (clientName) params.clientName = clientName;
    if (formaPago) params.formaPago = formaPago;
    if (financiadoraId) params.financiadoraId = financiadoraId;
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    if (tipoFactura) params.tipoFactura = tipoFactura;
    if (numeroFactura) params.numeroFactura = numeroFactura;
    if (search?.trim()) params.search = search.trim();

    return this.http.get<ComprobanteVentaResponse>(`${baseUrl}/facturas-ventas`, {
      params
    }).pipe(
      delay(800)
    )
  }

  createInvoice(invoice: Partial<FacturaVenta>) {
    return this.http.post<ComprobanteVentaResponse>(`${baseUrl}/facturas-ventas`, invoice).pipe(
      map((response): ResponseResult => ({ success: true, data: response.data, message: response.message })),
      catchError((error: any): Observable<ResponseResult> => of({
        success: false,
        error,
        message: error?.error?.message || error?.message || 'Error al crear la factura'
      }))
    );
  }

  updateInvoice(id: string, invoice: Partial<FacturaVenta>) {
    return this.http.patch<ComprobanteVentaResponse>(`${baseUrl}/facturas-ventas/${id}`, invoice).pipe(
      map((response): ResponseResult => ({ success: true, data: response.data, message: response.message })),
      catchError((error: any): Observable<ResponseResult> => of({
        success: false,
        error,
        message: error?.error?.message || error?.message || 'Error al actualizar la factura'
      }))
    );
  }

  getInvoiceById(id: string) {
    return this.http.get<ComprobanteVentaResponse>(`${baseUrl}/facturas-ventas/${id}`)
  }

  getFinanciadoras() {
    return this.http.get<{ success: boolean; data: FinanciadoraVenta[] }>(`${baseUrl}/financiadoras`);
  }

  getNotasResumen(id: string): Observable<FacturaNotasResumenResponse> {
    return this.http.get<FacturaNotasResumenResponse>(`${baseUrl}/facturas-ventas/${id}/notas-resumen`);
  }

  emitirInvoice(id: string) {
    return this.http.post<ComprobanteVentaResponse>(`${baseUrl}/facturas-ventas/${id}/emitir`, {}).pipe(
      map((response): ResponseResult => ({ success: true, data: response.data, message: response.message })),
      catchError((error: any): Observable<ResponseResult> => of({
        success: false,
        error,
        message: error?.error?.message || error?.message || 'Error al emitir la factura'
      }))
    );
  }

  emitirEstandarInvoice(id: string) {
    return this.http.post<ComprobanteVentaResponse>(`${baseUrl}/facturas-ventas/${id}/emitir-estandar`, {}).pipe(
      map((response): ResponseResult => ({ success: true, data: response.data, message: response.message })),
      catchError((error: any): Observable<ResponseResult> => of({
        success: false,
        error,
        message: error?.error?.message || error?.message || 'Error al emitir la factura'
      }))
    );
  }

  anularInvoice(id: string, motivo: string) {
    return this.http.post<ComprobanteVentaResponse>(`${baseUrl}/facturas-ventas/${id}/anular`, { motivo }).pipe(
      map((response): ResponseResult => ({ success: true, data: response.data, message: response.message })),
      catchError((error: any): Observable<ResponseResult> => of({
        success: false,
        error,
        message: error?.error?.message || error?.message || 'Error al anular la factura'
      }))
    );
  }

  retryInvoice(id: string) {
    return this.http.post<ComprobanteVentaResponse>(`${baseUrl}/facturas-ventas/${id}/reintentar`, {}).pipe(
      map((response): ResponseResult => ({ success: true, data: response.data, message: response.message })),
      catchError((error: any): Observable<ResponseResult> => of({
        success: false,
        error,
        message: error?.error?.message || error?.message || 'Error al reintentar la factura'
      }))
    );
  }

  deleteInvoice(id: string) {
    return this.http.delete<ComprobanteVentaResponse>(`${baseUrl}/facturas-ventas/${id}`).pipe(
      map((response): ResponseResult => ({ success: true, data: response.data, message: response.message })),
      catchError((error: any): Observable<ResponseResult> => of({
        success: false,
        error,
        message: error?.error?.message || error?.message || 'Error al eliminar la factura'
      }))
    );
  }

  registrarPago(id: string, pagoData: any) {
    return this.http.patch<ComprobanteVentaResponse>(`${baseUrl}/facturas-ventas/${id}/pago`, pagoData).pipe(
      map((response): ResponseResult => ({ success: true, data: response.data, message: response.message })),
      catchError((error: any): Observable<ResponseResult> => of({
        success: false,
        error,
        message: error?.error?.message || error?.message || 'Error al registrar el pago'
      }))
    );
  }

  downloadPDF(id: string): Observable<Blob> {
    return this.http.get(`${baseUrl}/facturas-ventas/${id}/pdf`, { responseType: 'blob' });
  }

  downloadXML(id: string): Observable<Blob> {
    return this.http.get(`${baseUrl}/facturas-ventas/${id}/xml`, { responseType: 'blob' });
  }

  reintentarAsiento(id: string) {
    return this.http.post<ComprobanteVentaResponse>(`${baseUrl}/facturas-ventas/${id}/reintentar-asiento`, {}).pipe(
      map((response): ResponseResult => ({ success: true, data: response.data, message: response.message })),
      catchError((error: any): Observable<ResponseResult> => of({ success: false, error, message: error.error.message }))
    );
  }

  sendEmail(id: string, email: string) {
    return this.http.post<ComprobanteVentaResponse>(`${baseUrl}/facturas-ventas/${id}/enviar-email`, { email }).pipe(
      map((response): ResponseResult => ({ success: true, data: response.data, message: response.message })),
      catchError((error: any): Observable<ResponseResult> => of({ success: false, error, message: error.error.message }))
    );
  }

  getAnticiposDisponibles(clienteId: string): Observable<any> {
    return this.http.get<any>(`${baseUrl}/pagos/anticipos-disponibles/cliente/${clienteId}`);
  }

  getAplicacionesAnticipo(facturaId: string): Observable<any> {
    return this.http.get<any>(`${baseUrl}/pagos/aplicaciones/factura-venta/${facturaId}`);
  }

}
