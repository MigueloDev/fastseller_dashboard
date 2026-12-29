# fastseller_dashboard — Resumen como base de tema

Documento de referencia **UI** del dashboard. Package manager: **pnpm** (no npm). Ver `memory/feedback_package_manager.md`.

**Monorepo (backend + contrato + deudas):** [`docs/PROJECT_OVERVIEW.md`](../docs/PROJECT_OVERVIEW.md) — fuente de verdad para análisis LLM.  
Al cambiar rutas, auth, contrato inbox o env, actualizar este archivo **y** el overview (regla `.cursor/rules/keep-project-docs-updated.mdc`).

---

## Identidad

| Item | Valor |
|------|--------|
| Stack | Next.js 15 App Router + React 19 + TypeScript |
| Producto | Dashboard VictoriaLeads (inbox + productos/inventario + ventas + entregas + reportes + calculadora) |
| Features | `/` (home métricas), `/inbox`, `/inbox/[jid]`, `/productos`, `/ventas` (+ `/nueva`, `/[id]/editar`), `/entregas` (+ `/nueva`, `/[id]/imprimir`), `/clientes`, `/usuarios` (roles), `/reportes` (+ `/ventas`, `/divisas`, `/kardex`, `/movimientos`), `/conversiones` (compra USDT multi-venta), `/cuentas` (caja operativa), `/calculadora` |
| Placeholders | `/scouting` |

---

## Stack y dependencias

| Paquete | Rol |
|---------|-----|
| `@clerk/nextjs` | Auth |
| `tailwindcss` ^4 + `@tailwindcss/postcss` | Estilos |
| `shadcn` + `@base-ui/react` | Primitivos UI (`base-nova`) |
| `class-variance-authority`, `clsx`, `tailwind-merge` | Variantes + `cn()` |
| `lucide-react` | Iconos |
| `react-hot-toast` | Toasts |
| `socket.io-client` | Realtime hacia el bot |
| `tw-animate-css` | Animaciones |
| `vitest` | Tests del motor de calculadora |
| `zustand` | Declarado pero **no usado** |

Scripts: `dev`, `build`, `start`, `lint`, `test`.

---

## Tema (preservar como base)

### Capa design system

| Archivo / carpeta | Qué aporta |
|-------------------|------------|
| `app/globals.css` | Tailwind 4, tokens oklch, `@theme inline`, dark preparado pero inactivo |
| `components.json` | Config shadcn `base-nova` |
| `components/ui/*` | Primitivos shadcn (Card, Alert…) + patrones propios: `page-header` (`PageContainer`/`PageHeader`), `status-badge`, `skeleton` (`Skeleton`/`TableSkeleton`), `empty-state`, `confirm-dialog`, `receipt-picker`, `receipt-viewer-dialog` |
| `lib/utils.ts` | `cn()` = `twMerge(clsx(...))` |
| `lib/toast.ts` | `notify` — wrapper de react-hot-toast (una sola notificación visible; bottom-right 4s vía `ToastProvider`) |
| `lib/ventas/money.ts` | `formatUsd` (`$ 1.234,56`) / `formatBs` (`Bs. 1.234,56`) en `es-VE` + métodos de pago |
| `lib/format.ts` | `formatDate` / `formatDateTime` (`dd/MM/yyyy[, HH:mm]`, `America/Caracas`) |
| `app/layout.tsx` | Geist + Geist Mono, `ClerkProvider`, `ToastProvider` |
| `postcss.config.mjs` | Plugin `@tailwindcss/postcss` |

Convenciones UI (layout, tipografía, semánticos, formularios): `CLAUDE.md`. Excepciones de layout: `/inbox` y `/entregas/[id]/imprimir`.

Dark mode: tokens existen; **no hay** toggle. Light only.

### Piel visual

- Shell: `bg-gray-50`, blanco, `border-gray-200`
- Acento violet: `violet-500/600/700`
- Chat: fondo `#f9fafb`; bot `#dcfce7` / `#15803d`
- Layout protegido: navbar en `(protected)/layout.tsx`; ConversationList solo en `inbox/layout.tsx`

---

## Auth y rutas

### Auth (Clerk)

- `ClerkProvider` en `app/layout.tsx`
- `middleware.ts`: `auth.protect()` en todo excepto `/sign-in(.*)` (incluye `/api/*`)
- Sign-in: `app/sign-in/[[...sign-in]]/page.tsx`
- Token hacia el bot: `useAuth().getToken()` → Bearer / socket. El session JWT debe traer claims `firstName` / `lastName` / `primaryEmail` (Clerk Dashboard → Sessions → Customize) para `agentName` en el backend sin `getUser`
- Rol (`ADMIN` | `VENDEDOR`) viene de `GET /me` (tabla `staff` en el bot). Nav y guards de ruta en `(protected)/layout.tsx`. El vendedor solo `/ventas` (sin editar) y `/clientes` (sin editar). `/usuarios` lo usa el admin.

### Rutas

| Ruta | Archivo | Notas |
|------|---------|-------|
| `/` | `app/(protected)/page.tsx` | Home métricas (`GET /metrics/summary`); chip brecha BCV↔Binance (`GET /rates` → `/calculadora`); tabs Hoy/Semana/Mes/Todo |
| `/sign-in` | `app/sign-in/[[...sign-in]]/page.tsx` | Pública |
| `/inbox` | `app/(protected)/inbox/page.tsx` | Lista / empty state |
| `/inbox/[jid]` | `app/(protected)/inbox/[jid]/page.tsx` | `ChatWindow` |
| `/productos` | `app/(protected)/productos/page.tsx` | CRUD catálogo + inventario; columna costo `purchasePriceUsd` |
| `/ventas` | `app/(protected)/ventas/page.tsx` | Lista + CxC; `?status=PENDIENTE\|PAGADA\|ANULADA`; filtro de entrega; ganancia bruta; popover de productos por fila; etiquetas en columna (máx. 1 + popover) |
| `/ventas/nueva` | `app/(protected)/ventas/nueva/page.tsx` | Crear venta |
| `/ventas/[id]` | `app/(protected)/ventas/[id]/page.tsx` | Detalle + pagos + editar/anular; si `debtInBs`, saldo en Bs fijos y dólar aproximado |
| `/ventas/[id]/editar` | `app/(protected)/ventas/[id]/editar/page.tsx` | Editar venta (`SaleForm`) |
| `/entregas` | `app/(protected)/entregas/page.tsx` | Lista notas de entrega; filtro status |
| `/entregas/nueva` | `app/(protected)/entregas/nueva/page.tsx` | Crear nota (`showValue` + líneas); descuenta stock |
| `/entregas/[id]` | `app/(protected)/entregas/[id]/page.tsx` | Detalle + anular |
| `/entregas/[id]/imprimir` | `app/(protected)/entregas/[id]/imprimir/page.tsx` | Documento + `window.print` (PDF del browser) |
| `/clientes` | `app/(protected)/clientes/page.tsx` | Listado + búsqueda + crear/editar (el vendedor no edita) |
| `/usuarios` | `app/(protected)/usuarios/page.tsx` | Admin: lista staff y cambia rol |
| `/reportes` | `app/(protected)/reportes/page.tsx` | Redirect → `/reportes/ventas`; `layout.tsx` con tabs |
| `/reportes/ventas` | `app/(protected)/reportes/ventas/page.tsx` | Reporte de ventas por rango + filtros estado/entrega/cobro/producto + resumen ganancia y divisas + desplegable por venta + por producto (restantes, variantes) + CSV |
| `/reportes/divisas` | `app/(protected)/reportes/divisas/page.tsx` | Conciliación Bs cobrados vs convertidos a USDT + compras del período; CSV detallado y resumen desde el backend |
| `/reportes/kardex` | `app/(protected)/reportes/kardex/page.tsx` | Kardex por producto/variante con saldo corrido + CSV |
| `/reportes/movimientos` | `app/(protected)/reportes/movimientos/page.tsx` | Ledger plano por producto (todas las variantes) + CSV; `?productId=` |
| `/calculadora` | `app/(protected)/calculadora/page.tsx` | ImportCalc VE (`GET /rates`) |
| `/whatsapp` | `app/(protected)/whatsapp/page.tsx` | Conexión del bot vía QR (`GET /whatsapp/status`, `POST /whatsapp/logout`, socket `bot_status`) |
| `/scouting` | `app/(protected)/scouting/page.tsx` | Stub |
| `/conversiones` | `app/(protected)/conversiones/page.tsx` | Compra de divisas (1 trade ↔ N ventas con Bs pendientes) |
| `/cuentas` | `app/(protected)/cuentas/page.tsx` | Lista de cuentas de caja (saldos) |
| `/cuentas/[id]` | `app/(protected)/cuentas/[id]/page.tsx` | Estado de cuenta + gasto/préstamo/manual + totales del rango + CSV |

### Env (ver `.env.example`)

| Variable | Uso |
|----------|-----|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk client |
| `CLERK_SECRET_KEY` | Clerk server / middleware |
| `NEXT_PUBLIC_BOT_URL` | REST + Socket.IO (inbox, productos, ventas, tasas, métricas) |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | p.ej. `/sign-in` |
| `NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL` | Post-login → `/` (home) |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FORCE_REDIRECT_URL` | Force redirect → `/` |

Vercel (cuando toque): Root Directory = `fastseller_dashboard`; `pk_live_` / `sk_live_`; `NEXT_PUBLIC_BOT_URL` = HTTPS del VPS. Ese origin de Vercel va en `DASHBOARD_URL` de `backend/deploy/.env`.

---

## Arquitectura UI

```mermaid
flowchart TD
  root[app/layout.tsx Clerk Geist globals]
  mw[middleware.ts auth.protect]
  pub["/sign-in"]
  shell["(protected)/layout.tsx navbar"]
  home["/"]
  inboxLayout["inbox/layout.tsx ConversationList"]
  inbox["/inbox + /inbox/jid"]
  productos["/productos"]
  ventas["/ventas"]
  entregas["/entregas"]
  clientes["/clientes"]
  calc["/calculadora"]
  cuentas["/cuentas"]
  stubs["/scouting /conversiones"]

  mw --> pub
  mw --> shell
  root --> mw
  shell --> home
  shell --> inboxLayout --> inbox
  shell --> productos
  shell --> ventas
  shell --> entregas
  shell --> clientes
  shell --> calc
  shell --> cuentas
  shell --> stubs
```

### Módulo home (dashboard)

| Path | Rol |
|------|-----|
| `app/(protected)/page.tsx` | PeriodTabs + BrechaChip + ganancia + barras de vendido + por cobrar + más vendidos |
| `components/dashboard/PeriodTabs.tsx` | Hoy / Semana / Mes / Todo |
| `components/dashboard/BrechaChip.tsx` | Chip gap % → dropdown BCV/Binance/brecha + link `/calculadora` |
| `components/dashboard/MetricCard.tsx` | Número grande reusable |
| `components/dashboard/ProfitCard.tsx` | Ganancia del período, margen y variación |
| `components/dashboard/TopProducts.tsx` | Top 5 por unidades + ganancia de línea |
| `components/dashboard/SalesChart.tsx` | Vendido: cifra, variación y barras (última en violeta) |
| `components/dashboard/PeriodDelta.tsx` | % contra la ventana anterior |
| `components/dashboard/LowStockAlert.tsx` | Alerta condicional → `/productos` |
| `lib/dashboard/period.ts` | `rangeForPeriod` → `from`/`to` ISO |
| `lib/api.ts` / `hooks/useApi.ts` | `getMetricsSummary` |
| `types/index.ts` | `MetricsSummary` |

### Módulo productos / inventario

| Path | Rol |
|------|-----|
| `app/(protected)/productos/page.tsx` | Lista + “Llegó mercancía” + dialogs |
| `components/productos/ProductTable.tsx` | Columna stock / lowStock / expand movimientos + link a `/reportes/movimientos` |
| `components/productos/ProductFormDialog.tsx` | Crear / editar (+ `minStock` + `purchasePriceUsd`) |
| `components/productos/StockMovementDialog.tsx` | ENTRADA/SALIDA/AJUSTE batch + confirmación |
| `components/productos/MovementHistory.tsx` | Tabla historial con badges por tipo |
| `components/productos/ProductTable.tsx` (stock) | Muestra **Disponible**; si hay reservas añade “N en físico · M comprometidas”; columna **Costo** |
| `components/productos/PriceInputs.tsx` | Niveles por `minQty` (REF_USD + REF_BS por fila) + Sugerir (`GET /rates`) + brecha % |
| `components/productos/VariantInputs.tsx` | Filas de variantes |
| `lib/api.ts` / `hooks/useApi.ts` | productos + stock/movements + `getRates` |
| `types/index.ts` | `Product*`, `Stock*`, `MovementType`, `PriceRef`, `ExchangeRates` |

Stock nunca se edita inline: solo vía movimientos. Sin página `/inventario` separada todavía.

Una venta sin entregar **reserva** stock en vez de descontarlo: `quantity` es el físico, `committed` lo reservado y `available = quantity − committed` es lo que se puede vender. `lowStock` (y la alerta del home) miran `available`.

### Módulo ventas

| Path | Rol |
|------|-----|
| `app/(protected)/ventas/page.tsx` | Lista + CxC; `?status=`; botón editar cliente por fila; ganancia bruta; popover de productos (cantidad, nombre, variante) por fila |
| `app/(protected)/ventas/nueva/page.tsx` | Wrapper `SaleForm` (crear) |
| `app/(protected)/ventas/[id]/page.tsx` | Detalle + pagos + editar/anular; si `debtInBs`, el saldo pendiente muestra los Bs fijos y el dólar aproximado |
| `app/(protected)/ventas/[id]/editar/page.tsx` | Wrapper `SaleForm` (editar) |
| `components/ventas/SaleForm.tsx` | Crear / editar venta (`initialSale?`); precio unitario por línea + tiers; en `REF_BS` campo opcional **Precio Bs** por línea (`unitPriceBs`, preview con BCV live; al editar se recarga desde el ítem) |
| `components/ventas/CustomerPicker.tsx` | Búsqueda cédula/nombre + feedback loading/vacío |
| `components/ventas/CreateCustomerDialog.tsx` | Thin wrapper → `CustomerFormDialog` (create) |
| `components/ventas/PriceModeSelector.tsx` | REF_USD / REF_BS |
| `components/ventas/SaleLineItem.tsx` | Línea producto/variante/qty/precio editable; `Precio Bs` opcional si `REF_BS` |
| `components/ventas/PaymentDialog.tsx` | Registrar abono (+ cuenta de caja filtrada por moneda; comprobante opcional → WebP; preview grande, Ctrl+V). Si `debtInBs`, «Pagar restante» usa los Bs fijos |
| `components/ventas/PaymentTimeline.tsx` | Historial pagos (Ver / Cambiar / Eliminar / Adjuntar; preview+confirmar antes de subir) |
| `components/ui/receipt-picker.tsx` | Input JPEG/PNG/WebP, preview grande (`object-contain`), clic a viewer, Ctrl+V |
| `components/ui/receipt-viewer-dialog.tsx` | Modal de imagen (URL firmada o object URL local) |
| `components/ventas/DeliveryBadge.tsx` | Badge Por entregar / Entregada (lista + detalle) |
| `components/ventas/ReceivablesCard.tsx` | CxC en listado |
| `lib/ve/cedula.ts` / `lib/ve/phone.ts` | Normalización VE |
| `lib/ventas/money.ts` | Formatos + métodos de pago + `priceOf(qty)` / `qtyByProduct` |
| `lib/ventas/receiptImage.ts` | Validación + clipboard + conversión JPEG/PNG/WebP → WebP (canvas, calidad 80 %) |

### Módulo entregas (notas de entrega)

Independiente de ventas: al crear descuenta stock (`POST /delivery-notes`). Toggle **Mostrar valores** (`showValue`): si está off, list/detalle/impresión ocultan precios (montos siguen en DB).

| Path | Rol |
|------|-----|
| `app/(protected)/entregas/page.tsx` | Lista + filtro status + link imprimir |
| `app/(protected)/entregas/nueva/page.tsx` | Wrapper `DeliveryNoteForm` |
| `app/(protected)/entregas/[id]/page.tsx` | Detalle + anular |
| `app/(protected)/entregas/[id]/imprimir/page.tsx` | Vista limpia + botón Imprimir / Guardar PDF |
| `components/entregas/DeliveryNoteForm.tsx` | Cliente + `showValue` + líneas |
| `components/entregas/DeliveryNoteLineItem.tsx` | Línea producto/variante/qty/(precio si showValue) |
| `components/entregas/DeliveryNotePrint.tsx` | Documento imprimible (precios condicionales) |
| `lib/api.ts` / `hooks/useApi.ts` | `getDeliveryNotes` / `getDeliveryNote` / `createDeliveryNote` / `voidDeliveryNote` |
| `types/index.ts` | `DeliveryNote*`, `DeliveryNoteStatus`, `CreateDeliveryNotePayload` |

Nav: **Entregas** en desktop; tab móvil. Shell con `print:hidden` para que la ruta `/imprimir` salga limpia.

### Módulo reportes

| Path | Rol |
|------|-----|
| `app/(protected)/reportes/layout.tsx` | Header + tabs Ventas / Divisas / Kardex / Movimientos |
| `app/(protected)/reportes/page.tsx` | Redirect a `/reportes/ventas` |
| `app/(protected)/reportes/ventas/page.tsx` | Cards vendidas/ganancia/cobrado/saldo + USD/Bs/USDT + filtro producto + tabla con popover de ítems y desplegable de divisas + lista a crédito + por producto (restantes, switch variantes) + CSV |
| `app/(protected)/reportes/divisas/page.tsx` | Cards Bs cobrados/convertidos/pendientes + USDT; tabla por venta + compras del período; CSV detallado/resumen via `GET /reports/fx/csv` |
| `app/(protected)/reportes/kardex/page.tsx` | Selector producto/variante + tabla con saldo corrido + CSV |
| `app/(protected)/reportes/movimientos/page.tsx` | Selector producto + ledger plano (todas las variantes) + CSV |
| `components/reportes/ReportRange.tsx` | `PeriodTabs` + rango manual con `<input type="date">`; exporta `rangeQuery` / `rangeLabel` |
| `lib/reports/csv.ts` | `toCsv` / `downloadCsv` (BOM para Excel) / `csvDateTime` — sin librerías |

Estado de cobro (derivado, no enum DB): **Pagada** / **Abonada** (PENDIENTE con pagos) / **A crédito** (PENDIENTE sin pagos). El CSV concatena bloques `Cobro` (`byPaymentState`) y `Productos vendidos` (`byProduct`, con restantes y ganancia). Helper `lib/reports/byProduct.ts` agrupa variantes cuando el switch está apagado.

Divisas: `GET /reports/fx` — ventas con pagos BS (`createdAt` en rango, historial completo de pagos/allocations) + compras (`purchasedAt` en rango). Identidad `bsCobrados = bsConvertidos + bsPendientes`. CSV: `GET /reports/fx/csv` (`mode=detail` filas + TOTAL + Resumen, o `mode=summary` solo-totales). Sin IDs de venta/compra.

El rango manual manda sobre el tab de período; limpiarlo vuelve al tab.

### Módulo clientes

| Path | Rol |
|------|-----|
| `app/(protected)/clientes/page.tsx` | Listado + búsqueda + crear/editar |
| `components/clientes/CustomerFormDialog.tsx` | Create / edit (cédula, nombre, apellido, tel VE) |

### Módulo caja operativa

| Path | Rol |
|------|-----|
| `app/(protected)/cuentas/page.tsx` | Cards de cuentas (alias, institución, titular, moneda, saldo) + crear |
| `app/(protected)/cuentas/[id]/page.tsx` | Estado de cuenta: ReportRange, saldo corrido, totales del período (entradas/salidas/cierre + gastos/préstamos), movimiento, CSV |
| `components/cuentas/AccountFormDialog.tsx` | Crear / editar cuenta |
| `components/cuentas/CashMovementDialog.tsx` | Intenciones: Entrada / Salida / Ajuste / Gasto / Préstamo otorgado / Cobro |
| `components/cuentas/CashAccountSelect.tsx` | Picker filtrado por moneda + `pickDefaultAccount` |

Nav desktop: **Cuentas** junto a Divisas. Sin tab mobile v1. Techo: Zelle/efectivo USD → Binance hasta que haya más cuentas USD.

### Módulo compra de divisas

| Path | Rol |
|------|-----|
| `app/(protected)/conversiones/page.tsx` | Resumen + multi-select ventas + “Sale de”/“Entra a” (cuentas BS/USD) + registrar compra USDT (+ captura con preview grande / Ctrl+V) + historial |
| `lib/api.ts` / `hooks/useApi.ts` | `getCurrencyPurchases`, `getEligibleSalesForFx`, `createCurrencyPurchase` (`saleIds[]`, `fromAccountId`, `toAccountId`), `getCurrencyPurchaseReceiptUrl` |
| `types/index.ts` | `CurrencyPurchase` (`allocations[]`, `hasReceipt`), `CurrencyPurchaseAllocation`, `EligibleSaleForFx`, … |

Ganancia realizada: `Σ USDT + Σ USD atribuidos − costo snapshot`, estampada en la allocation de cierre (venta `PAGADA` sin Bs pendientes) o al liquidar si los Bs ya estaban convertidos. Una compra puede agrupar N ventas; varias compras en el tiempo por venta siguen OK (cada una consume el `bsAvailable` actual). Captura opcional → `compras_usdt/{purchaseId}/`; preview grande + Ctrl+V al adjuntar; se ve en modal.

### Módulo calculadora

| Path | Rol |
|------|-----|
| `app/(protected)/calculadora/page.tsx` | UI + `useApi().getRates()` |
| `lib/calculadora/types.ts` | Tipos Inputs/Results |
| `lib/calculadora/calculations.ts` | `compute()` |
| `lib/calculadora/calculations.test.ts` | Suite Vitest (9 casos) |
| `components/calculadora/*` | CostInputs, RateDisplay, ResultsDashboard, SpreadAlert |

### Componentes inbox

| Componente | Rol |
|------------|-----|
| `ConversationList` | Lista (solo bajo `/inbox`) |
| `ChatWindow` | Mensajes |
| `MessageBubble` | Burbujas |
| `IntentBadge` / `StatusBadge` | Labels |
| `NavLink` | Nav activa |
| `ToastProvider` | react-hot-toast |

Backend bot (externo): `GET/PATCH` conversaciones, `POST /send`, `GET /rates`, socket events. Productos y calculadora usan tasas del bot vía `useApi().getRates()`.

---

## Nota sobre `CLAUDE.md`

`CLAUDE.md` redirige aquí. Este archivo es la fuente de verdad.
