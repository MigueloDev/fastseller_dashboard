'use client'

import { useCallback, useMemo } from 'react'
import { useAuth } from '@clerk/nextjs'
import { api } from '@/lib/api'
import type {
  CreateCustomerPayload,
  LeadPayload,
  CreateDeliveryNotePayload,
  CreateMovementPayload,
  CreatePaymentPayload,
  CreateSalePayload,
  SaleChargeInput,
  SaleDeliveryInput,
  CreateCurrencyPurchasePayload,
  CreateCashAccountPayload,
  PatchCashAccountPayload,
  CreateCashMovementPayload,
  CreateCashTransferPayload,
  ProductWritePayload,
  StaffRole,
} from '@/types'

export function useApi() {
  const { getToken } = useAuth()

  const withToken = useCallback(async <T,>(
    fn: (token: string) => Promise<T>
  ): Promise<T> => {
    const token = await getToken()

    if (!token) {
      throw new Error('No autenticado')
    }

    return fn(token)
  }, [getToken])

  return useMemo(() => ({
    getConversations: () =>
      withToken(token => api.getConversations(token)),

    getMessages: (jid: string) =>
      withToken(token => api.getMessages(token, jid)),

    updateStatus: (jid: string, status: string) =>
      withToken(token => api.updateStatus(token, jid, status)),

    sendMessage: (jid: string, text: string) =>
      withToken(token => api.sendMessage(token, jid, text)),

    getProducts: (includeInactive = false) =>
      withToken(token => api.getProducts(token, includeInactive)),

    getProduct: (id: string) =>
      withToken(token => api.getProduct(token, id)),

    createProduct: (data: ProductWritePayload) =>
      withToken(token => api.createProduct(token, data)),

    updateProduct: (id: string, data: ProductWritePayload) =>
      withToken(token => api.updateProduct(token, id, data)),

    deleteProduct: (id: string) =>
      withToken(token => api.deleteProduct(token, id)),

    getRates: () => withToken(token => api.getRates(token)),

    updateRate: (body: { source: 'BCV' | 'BINANCE'; rate?: number }) =>
      withToken(token => api.updateRate(token, body)),

    getRatesHistory: (limit = 24) =>
      withToken(token => api.getRatesHistory(token, limit)),

    getWhatsAppStatus: () =>
      withToken(token => api.getWhatsAppStatus(token)),

    logoutWhatsApp: () =>
      withToken(token => api.logoutWhatsApp(token)),

    getStock: () => withToken(token => api.getStock(token)),

    getProductStock: (id: string, movementsLimit = 20) =>
      withToken(token => api.getProductStock(token, id, movementsLimit)),

    createMovements: (movements: CreateMovementPayload[]) =>
      withToken(token => api.createMovements(token, movements)),

    getMovements: (params?: {
      productId?: string
      variantId?: string
      type?: string
      from?: string
      to?: string
      limit?: number
      offset?: number
    }) => withToken(token => api.getMovements(token, params)),

    getCustomers: (q?: string) =>
      withToken(token => api.getCustomers(token, q)),

    createCustomer: (data: CreateCustomerPayload) =>
      withToken(token => api.createCustomer(token, data)),

    updateCustomer: (
      id: string,
      data: Partial<{
        cedula: string
        firstName: string
        lastName: string
        phone: string | null
        jid: string | null
        note: string | null
        active: boolean
      }>
    ) => withToken(token => api.updateCustomer(token, id, data)),

    getLeads: (q?: string) =>
      withToken(token => api.getLeads(token, q)),

    createLead: (data: LeadPayload) =>
      withToken(token => api.createLead(token, data)),

    updateLead: (id: string, data: Partial<LeadPayload>) =>
      withToken(token => api.updateLead(token, id, data)),

    deleteLead: (id: string) =>
      withToken(token => api.deleteLead(token, id)),

    getSales: (params?: {
      status?: string
      delivery?: string
      deliveryType?: string
      customerId?: string
      tagId?: string
      from?: string
      to?: string
      limit?: number
      offset?: number
    }) => withToken(token => api.getSales(token, params)),

    getSale: (id: string) => withToken(token => api.getSale(token, id)),

    createSale: (data: CreateSalePayload) =>
      withToken(token => api.createSale(token, data)),

    updateSale: (saleId: string, data: CreateSalePayload) =>
      withToken(token => api.updateSale(token, saleId, data)),

    addPayment: (saleId: string, data: CreatePaymentPayload) =>
      withToken(token => api.addPayment(token, saleId, data)),

    getPaymentReceiptUrl: (paymentId: string) =>
      withToken(token => api.getPaymentReceiptUrl(token, paymentId)),

    putPaymentReceipt: (paymentId: string, data: { receiptBase64: string }) =>
      withToken(token => api.putPaymentReceipt(token, paymentId, data)),

    deletePaymentReceipt: (paymentId: string) =>
      withToken(token => api.deletePaymentReceipt(token, paymentId)),

    getSaleContractPdf: (saleId: string) =>
      withToken(token => api.getSaleContractPdf(token, saleId)),

    getSaleReceiptPdf: (saleId: string) =>
      withToken(token => api.getSaleReceiptPdf(token, saleId)),

    getSaleReceiptLink: (saleId: string) =>
      withToken(token => api.getSaleReceiptLink(token, saleId)),

    getLayawayDue: (withinDays: number) =>
      withToken(token => api.getLayawayDue(token, withinDays)),

    setSaleTags: (saleId: string, tagIds: string[]) =>
      withToken(token => api.setSaleTags(token, saleId, tagIds)),

    getTags: () => withToken(token => api.getTags(token)),

    createTag: (data: { name: string; color?: string }) =>
      withToken(token => api.createTag(token, data)),

    updateTag: (
      id: string,
      data: Partial<{ name: string; color: string | null; active: boolean }>,
    ) => withToken(token => api.updateTag(token, id, data)),

    createContractLink: (saleId: string) =>
      withToken(token => api.createContractLink(token, saleId)),

    voidSale: (saleId: string) =>
      withToken(token => api.voidSale(token, saleId)),

    deliverSale: (saleId: string) =>
      withToken(token => api.deliverSale(token, saleId)),

    undeliverSale: (saleId: string) =>
      withToken(token => api.undeliverSale(token, saleId)),

    setSaleDelivery: (saleId: string, data: SaleDeliveryInput) =>
      withToken(token => api.setSaleDelivery(token, saleId, data)),

    addSaleCharge: (saleId: string, data: SaleChargeInput) =>
      withToken(token => api.addSaleCharge(token, saleId, data)),

    deleteSaleCharge: (saleId: string, chargeId: string) =>
      withToken(token => api.deleteSaleCharge(token, saleId, chargeId)),

    getDeliveryNotes: (params?: {
      status?: string
      customerId?: string
      from?: string
      to?: string
      limit?: number
      offset?: number
    }) => withToken(token => api.getDeliveryNotes(token, params)),

    getDeliveryNote: (id: string) =>
      withToken(token => api.getDeliveryNote(token, id)),

    createDeliveryNote: (data: CreateDeliveryNotePayload) =>
      withToken(token => api.createDeliveryNote(token, data)),

    voidDeliveryNote: (id: string) =>
      withToken(token => api.voidDeliveryNote(token, id)),

    getReceivables: () => withToken(token => api.getReceivables(token)),

    getMetricsSummary: (params?: { from?: string; to?: string }) =>
      withToken(token => api.getMetricsSummary(token, params)),

    getSalesReport: (params?: {
      from?: string
      to?: string
      status?: string
      delivery?: string
      customerId?: string
      paymentState?: string
      method?: string
      accountId?: string
      productId?: string
      variantId?: string
    }) => withToken(token => api.getSalesReport(token, params)),

    getPaymentsReport: (params?: { from?: string; to?: string; method?: string }) =>
      withToken(token => api.getPaymentsReport(token, params)),

    getFxReport: (params?: { from?: string; to?: string }) =>
      withToken(token => api.getFxReport(token, params)),

    getFxReportCsv: (params?: {
      from?: string
      to?: string
      mode?: 'detail' | 'summary'
    }) => withToken(token => api.getFxReportCsv(token, params)),

    getKardex: (params: {
      productId: string
      variantId?: string | null
      from?: string
      to?: string
    }) => withToken(token => api.getKardex(token, params)),

    getProductMovementsReport: (params: {
      productId: string
      from?: string
      to?: string
    }) => withToken(token => api.getProductMovementsReport(token, params)),

    getCurrencyPurchases: (params?: { limit?: number; offset?: number }) =>
      withToken(token => api.getCurrencyPurchases(token, params)),

    getEligibleSalesForFx: (limit = 50) =>
      withToken(token => api.getEligibleSalesForFx(token, limit)),

    createCurrencyPurchase: (data: CreateCurrencyPurchasePayload) =>
      withToken(token => api.createCurrencyPurchase(token, data)),

    getCurrencyPurchaseReceiptUrl: (purchaseId: string) =>
      withToken(token => api.getCurrencyPurchaseReceiptUrl(token, purchaseId)),

    getCashAccounts: () => withToken(token => api.getCashAccounts(token)),

    getCashAccount: (
      id: string,
      params?: { from?: string; to?: string; limit?: number; offset?: number },
    ) => withToken(token => api.getCashAccount(token, id, params)),

    createCashAccount: (data: CreateCashAccountPayload) =>
      withToken(token => api.createCashAccount(token, data)),

    updateCashAccount: (id: string, data: PatchCashAccountPayload) =>
      withToken(token => api.updateCashAccount(token, id, data)),

    createCashMovement: (accountId: string, data: CreateCashMovementPayload) =>
      withToken(token => api.createCashMovement(token, accountId, data)),

    createCashTransfer: (data: CreateCashTransferPayload) =>
      withToken(token => api.createCashTransfer(token, data)),

    getMe: () => withToken(token => api.getMe(token)),

    getStaff: () => withToken(token => api.getStaff(token)),

    updateStaffRole: (id: string, role: StaffRole) =>
      withToken(token => api.updateStaffRole(token, id, role)),
  }), [withToken])
}
