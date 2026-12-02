import { describe, it, expect } from 'vitest'
import {
    assignToVariant,
    computeUnassignedStock,
    findDuplicateVariantName,
    repackageVariants,
    sumVariantStock,
    toFormVariants,
    toPayloadVariants
} from './productVariants'

describe('productVariants (formulario)', () => {
    it('API → form convierte unidad mínima a paquetes del empaque', () => {
        expect(
            toFormVariants(
                [
                    { id: 1, name: 'Verde', stock: 12 },
                    { id: 2, name: 'Negro', stock: 6 }
                ],
                6
            )
        ).toEqual([
            { id: 1, name: 'Verde', stock: 2 },
            { id: 2, name: 'Negro', stock: 1 }
        ])
    })

    it('API sin variantes (o ausentes) → lista vacía', () => {
        expect(toFormVariants(undefined, 1)).toEqual([])
        expect(toFormVariants(null, 1)).toEqual([])
    })

    it('form → payload convierte a unidad mínima, recorta nombres y omite id de las nuevas', () => {
        expect(
            toPayloadVariants(
                [
                    { id: 1, name: ' Verde ', stock: 2 },
                    { name: 'Gris', stock: 0.5 }
                ],
                6
            )
        ).toEqual([
            { id: 1, name: 'Verde', stock: 12 },
            { name: 'Gris', stock: 3 }
        ])
    })

    it('suma con Big.js (sin drift de float)', () => {
        expect(sumVariantStock([{ stock: 0.1 }, { stock: 0.2 }])).toBe(0.3)
        expect(sumVariantStock([])).toBe(0)
    })

    it('sin asignar = total − Σ variantes (positivo o negativo)', () => {
        expect(computeUnassignedStock(10, [{ stock: 2 }, { stock: 6 }])).toBe(2)
        expect(computeUnassignedStock(7, [{ stock: 2 }, { stock: 6 }])).toBe(-1)
        expect(computeUnassignedStock(8, [{ stock: 2 }, { stock: 6 }])).toBe(0)
    })

    it('detecta nombres repetidos sin importar mayúsculas ni espacios', () => {
        expect(findDuplicateVariantName([{ name: 'Verde' }, { name: ' verde ' }])).toBe('verde')
        expect(findDuplicateVariantName([{ name: 'Verde' }, { name: 'Negro' }])).toBeNull()
        expect(findDuplicateVariantName([{ name: '' }, { name: '' }])).toBeNull()
    })

    it('asigna lo sin asignar a una variante (y no deja negativos)', () => {
        const variants = [
            { name: 'Verde', stock: 2 },
            { name: 'Negro', stock: 6 }
        ]
        expect(assignToVariant(variants, 1, 2)?.[1].stock).toBe(8)
        expect(assignToVariant(variants, 0, -1)?.[0].stock).toBe(1)
        expect(assignToVariant(variants, 0, -3)).toBeNull()
        expect(assignToVariant(variants, 5, 1)).toBeNull()
    })

    it('re-empaca preservando las unidades físicas', () => {
        expect(repackageVariants([{ name: 'Verde', stock: 2 }], 12, 24)).toEqual([
            { name: 'Verde', stock: 1 }
        ])
    })
})

import { buildVariantsSubmission, sumTextVariants, toTextFormVariants } from './productVariants'

describe('productVariants · PWA (stock en texto)', () => {
    it('API → form en texto (paquetes)', () => {
        expect(toTextFormVariants([{ id: 1, name: 'Verde', stock: 12 }], 6)).toEqual([
            { id: 1, name: 'Verde', stock: '2' }
        ])
    })

    it('suma textos con coma o punto e ignora inválidos', () => {
        expect(
            sumTextVariants([
                { name: 'A', stock: '1,5' },
                { name: 'B', stock: '2.5' },
                { name: 'C', stock: 'x' }
            ])
        ).toBe(4)
    })

    it('feature APAGADA: no envía variants y el stock es el digitado', () => {
        expect(
            buildVariantsSubmission({
                enabled: false,
                variants: [{ name: 'Verde', stock: '2' }],
                packagingValue: 1,
                unassignedStock: 5
            })
        ).toEqual({ ok: true, stockPackages: null })
    })

    it('con unidades sin asignar NO deja guardar', () => {
        const r = buildVariantsSubmission({
            enabled: true,
            variants: [{ name: 'Verde', stock: '2' }],
            packagingValue: 1,
            unassignedStock: 2
        })
        expect(r.ok).toBe(false)
    })

    it('valida nombre, stock y duplicados', () => {
        const run = (variants: Array<{ name: string; stock: string }>) =>
            buildVariantsSubmission({ enabled: true, variants, packagingValue: 1, unassignedStock: 0 })
        expect(run([{ name: ' ', stock: '1' }])).toMatchObject({ ok: false })
        expect(run([{ name: 'Verde', stock: '-1' }])).toMatchObject({ ok: false })
        expect(run([{ name: 'Verde', stock: 'abc' }])).toMatchObject({ ok: false })
        expect(
            run([
                { name: 'Verde', stock: '1' },
                { name: 'VERDE', stock: '1' }
            ])
        ).toMatchObject({ ok: false })
    })

    it('con variantes: payload en unidad mínima y stock = Σ (paquetes)', () => {
        expect(
            buildVariantsSubmission({
                enabled: true,
                variants: [
                    { id: 4, name: ' Verde ', stock: '2' },
                    { name: 'Negro', stock: '1,5' }
                ],
                packagingValue: 6,
                unassignedStock: 0
            })
        ).toEqual({
            ok: true,
            variants: [
                { id: 4, name: 'Verde', stock: 12 },
                { name: 'Negro', stock: 9 }
            ],
            stockPackages: 3.5
        })
    })

    it('lista vacía con la feature activa: envía [] (deja de tener variantes)', () => {
        expect(
            buildVariantsSubmission({ enabled: true, variants: [], packagingValue: 1, unassignedStock: 0 })
        ).toEqual({ ok: true, variants: [], stockPackages: null })
    })
})
