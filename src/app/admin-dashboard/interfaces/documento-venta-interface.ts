import { ClientesInterfaceResponse } from "./clientes-interface";
import { Vendedor } from "./catalogs-interface";
import { CreatedBy } from "./factura-compra-interface";
import { CuentaBancaria, PaymentStatus } from "./pagos-interface";
import { ArticulosInterface } from "./productos-interface";

// export interface ComprobanteVentaResponseTemp {
// count: number;
// pages: number;
// comprobantes: FacturaVenta[];
// }

export interface ComprobanteVentaResponse {
    success: boolean;
    data: GetFacturaRequest[];
    message?: string;
    meta?: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}

export interface ItemFactura {
    id?: string;
    articuloId: string;
    articulo?: ArticulosInterface;
    description: string;
    unitPrice: number;
    iva: number;
    impuestoId?: string;
    valor_iva?: number;
    discount: number;
    valor_discount?: number;
    quantity: number;
    subtotal?: number;
    importe: number;
    total?: number;
}

export interface FacturaVenta {
    id: string;
    prefijo: string;
    comprobante: string;
    comprobante_completo: string;
    status: InvoiceStatus;
    vendedor: string;
    vendedorRel?: Vendedor | null;
    canalVenta: string;
    fecha: string;
    tipoFactura: TipoFactura;
    formaPago: FormaPago;
    esFinanciacionExterna?: boolean;
    financiadoraId?: string | null;
    financiadora?: FinanciadoraVenta | null;
    metodoPago?: string;
    cuentaBancariaId?: string;
    fechaVencimiento?: string;
    items: ItemFactura[];
    iva: number;
    descuento: number;
    client: ClientesInterfaceResponse;
    clientId: string;
    subtotal: number;
    total: number;
    cufe?: string;
    dianStatus: DianStatus;
    createdBy?: CreatedBy;
    createdById: string;
    createdAt: Date;
    saveAsDraft?: boolean;
    factusNumberingRangeId?: number | null;
    factusResolutionNumber?: string | null;
    factusRangePrefix?: string | null;
}

export interface CatalogsItems {
    id: number;
    codigo: string;
    nombre: string;
    state: boolean;
}

export interface GetFacturaRequest {
    id: string;
    tipoFactura: TipoFactura;
    prefijo: string;
    comprobante: string;
    comprobante_completo: string;
    status: InvoiceStatus;
    dianStatus: DianStatus;
    vendedor: string | null;
    vendedorRel?: Vendedor | null;
    canalVenta: string;
    canalVentaRel: CatalogsItems;
    formaPago: FormaPago;
    esFinanciacionExterna: boolean;
    financiadoraId: string | null;
    financiadora?: FinanciadoraVenta | null;
    metodoPago: string | null;
    metodoPagoRel: CatalogsItems;
    cuentaBancariaId: string | null;
    cuentaBancaria: CuentaBancaria;
    fecha: string; // ISO date (YYYY-MM-DD)
    fechaVencimiento: string | null;
    asientoError: string | null;
    fechaAsientoError: string | null;
    items: GetFacturaItemRequest[];
    iva: number;
    descuento: number;
    client: ClientesInterfaceResponse;
    clientId: string;
    subtotal: number;
    total: number;
    totalPagado: number;
    saldoPendiente: number;
    paymentStatus: PaymentStatus;
    notasResumen?: FacturaNotasResumen;
    cufe: string | null;
    xmlUrl: string | null;
    pdfUrl: string | null;
    qrCode: string | null;
    proveedorResponse: string | null;
    dianResponse: string | null;
    mensajeError: string | null;
    fechaEnvioDIAN: string | null;
    fechaAceptacionDIAN: string | null;
    intentosEnvio: number;
    observaciones: string | null;
    factusNumberingRangeId?: number | null;
    factusResolutionNumber?: string | null;
    factusRangePrefix?: string | null;
    createdBy: CreatedBy;
    createdById: string;
    createdAt: string; // ISO datetime
}

interface GetFacturaItemRequest {
    id: string;
    articulo: ArticulosInterface;
    articuloId: string;
    description: string;
    unitPrice: number;
    iva: number;
    impuestoId?: string;
    valor_iva: number;
    discount: number;
    valor_discount: number;
    quantity: number;
    subtotal: number;
    importe: number;
    total: number;
    facturaId: string;
    createdAt: string; // ISO datetime
}

export interface NotaAjusteResumenItem {
    id: string;
    tipo: 'credito' | 'debito';
    numeroCompleto: string | null;
    fecha: string;
    concepto?: string | null;
    motivo: string;
    total: number;
    estado: string;
    estadoDIAN?: string;
    afectaSaldo: boolean;
    valorAplicadoCartera: number;
    esReembolsoAbono: boolean;
}

export interface FacturaNotasResumen {
    facturaId: string;
    totalFactura: number;
    totalNCAplicado: number;
    totalNDAplicado?: number;
    netoExigible: number;
    tieneNota: boolean;
    countNC: number;
    countND: number;
    countBorrador?: number;
    items?: NotaAjusteResumenItem[];
}

export interface FacturaNotasResumenResponse {
    success: boolean;
    data: FacturaNotasResumen;
    message?: string;
}

export interface InvoiceFilters {
    status?: string;
    noStatus?: string;
    type?: string;
    tipoFactura?: string;
    numeroFactura?: string;
    clientName?: string;
    formaPago?: string;
    financiadoraId?: string;
    startDate?: string;
    endDate?: string;
}

export enum TipoFactura {
    ELECTRONICA = 'ELECTRONICA',
    STANDARD = 'ESTANDAR',
}

export enum FormaPago {
    CONTADO = 'CONTADO',
    CREDITO = 'CREDITO',
}

export enum InvoiceStatus {
    DRAFT = 'draft', // Borrador - editable
    PENDING_DIAN = 'pending_dian', // Enviando a DIAN
    ACCEPTED = 'accepted', // Aceptada por DIAN (tiene CUFE)
    REJECTED = 'rejected', // Rechazada por DIAN (corregir y reenviar)
    PAID = 'paid', // Pagada
    CANCELLED = 'anulada', // Anulada (requiere nota crédito)
    ISSUED = 'issued', // Emitida (para facturas comunes)
    ERROR_ASIENTO = 'error_asiento' // Error generado el asiento
}

export enum DianStatus {
    PENDING = 'pending', // Esperando envío
    SENT = 'sent', // Enviada a proveedor tecnológico
    PROCESSING = 'processing', // Proveedor validando
    ACCEPTED = 'accepted', // DIAN aprobó (tiene CUFE)
    REJECTED = 'rejected', // DIAN rechazó
    CANCELLED = 'cancelled' // Anulada (nota crédito enviada)
}

export interface FinanciadoraVenta {
    id: string;
    nombre: string;
    nit?: string | null;
    activo?: boolean;
}
