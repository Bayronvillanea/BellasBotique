import { useEffect, useState } from 'react'
import type { Product } from '../types/product'
import { PRODUCTS_STORAGE_KEY, loadProducts } from '../utils/shopStorage'
import type { StorageReadResult } from '../utils/shopStorage'

/** Productos guardados en localStorage. Se actualizan solos si otra pestaña los modifica. */
export function useProducts(): [StorageReadResult<Product[]>, (result: StorageReadResult<Product[]>) => void] {
  const [result, setResult] = useState(loadProducts)

  useEffect(() => {
    function refreshProducts(event: StorageEvent) {
      if (event.key === PRODUCTS_STORAGE_KEY) setResult(loadProducts())
    }
    window.addEventListener('storage', refreshProducts)
    return () => window.removeEventListener('storage', refreshProducts)
  }, [])

  return [result, setResult]
}
