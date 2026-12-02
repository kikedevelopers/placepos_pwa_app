import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query'
import {
    getProductVariantsSetting,
    updateProductVariantsSetting,
    type ProductVariantsConfig
} from '$lib/api/requests/appSettings'
import { SETTINGS_KEYS } from '$lib/modules/Settings/pages/Settings/constants/queryKeys'
import { PRODUCT_KEYS } from '$lib/modules/Inventory/constants/queryKeys'
import { POS_KEYS } from '$lib/modules/POS/constants/queryKeys'

/**
 * Flag «variantes de producto». Compartido: lo leen Configuraciones (que lo
 * edita), el formulario de producto y el listado del inventario. Ante la duda
 * (cargando o error: backend que no conoce el endpoint) se trata como APAGADO
 * con `isProductVariantsOn`.
 */
export const useProductVariantsSetting = () =>
    createQuery({
        queryKey: SETTINGS_KEYS.productVariants,
        queryFn: getProductVariantsSetting,
        retry: false,
        staleTime: 60_000
    })

/** `true` solo si el backend respondió `enabled: true`. */
export const isProductVariantsOn = (data: ProductVariantsConfig | undefined | null): boolean =>
    data?.enabled === true

export const useUpdateProductVariantsSetting = () => {
    const queryClient = useQueryClient()
    return createMutation({
        mutationFn: (payload: ProductVariantsConfig) => updateProductVariantsSetting(payload),
        onSuccess: (data) => {
            queryClient.setQueryData(SETTINGS_KEYS.productVariants, data)
            // Inventario y POS traen (o dejan de traer) las variantes.
            queryClient.invalidateQueries({ queryKey: SETTINGS_KEYS.productVariants })
            queryClient.invalidateQueries({ queryKey: PRODUCT_KEYS.list })
            queryClient.invalidateQueries({ queryKey: POS_KEYS.items })
        }
    })
}
