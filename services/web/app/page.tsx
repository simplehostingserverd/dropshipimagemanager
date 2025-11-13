'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'

interface Product {
  id: string
  sku: string
  title: string
  status: string
  images: Image[]
  _count: { images: number }
}

interface Image {
  id: string
  filename: string
  pathProcessed: string | null
  status: string
  versions: ImageVersion[]
}

interface ImageVersion {
  versionType: string
  path: string
  sizePx: number | null
}

export default function Home() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [pages, setPages] = useState(0)

  const fetchProducts = async () => {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '20',
        ...(search && { search })
      })

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/products?${params}`)
      const data = await response.json()

      setProducts(data.products || [])
      setTotal(data.total || 0)
      setPages(data.pages || 0)
    } catch (error) {
      console.error('Failed to fetch products:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProducts()
  }, [page, search])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
    fetchProducts()
  }

  const getImageUrl = (image: Image, type: string = 'thumb') => {
    if (!image.pathProcessed) return '/placeholder.jpg'

    const version = image.versions.find(v => v.versionType === type)
    if (version) {
      return `${process.env.NEXT_PUBLIC_S3_ENDPOINT || 'https://ewr1.vultrobjects.com'}/${process.env.NEXT_PUBLIC_S3_BUCKET || 'dropship-images'}/${version.path}`
    }

    // Fallback to first available version
    const firstVersion = image.versions[0]
    if (firstVersion) {
      return `${process.env.NEXT_PUBLIC_S3_ENDPOINT || 'https://ewr1.vultrobjects.com'}/${process.env.NEXT_PUBLIC_S3_BUCKET || 'dropship-images'}/${firstVersion.path}`
    }

    return '/placeholder.jpg'
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-semibold">Product Gallery</h2>
        <div className="text-sm text-muted-foreground">
          {total} products total
        </div>
      </div>

      {/* Search */}
      <form onSubmit={handleSearch} className="flex gap-2">
        <input
          type="text"
          placeholder="Search by SKU or title..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 px-3 py-2 border border-input rounded-md bg-background"
        />
        <button
          type="submit"
          className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
        >
          Search
        </button>
      </form>

      {/* Products Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {products.map((product) => (
          <div key={product.id} className="border border-border rounded-lg overflow-hidden bg-card">
            <div className="aspect-square relative bg-muted">
              {product.images.length > 0 ? (
                <Image
                  src={getImageUrl(product.images[0])}
                  alt={product.title}
                  fill
                  className="object-cover"
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
                />
              ) : (
                <div className="flex items-center justify-center h-full text-muted-foreground">
                  No image
                </div>
              )}
            </div>

            <div className="p-4">
              <h3 className="font-medium text-sm mb-1">{product.title}</h3>
              <p className="text-xs text-muted-foreground mb-2">{product.sku}</p>

              <div className="flex justify-between items-center">
                <span className={`text-xs px-2 py-1 rounded ${
                  product.status === 'approved' ? 'bg-green-100 text-green-800' :
                  product.status === 'processed' ? 'bg-blue-100 text-blue-800' :
                  'bg-yellow-100 text-yellow-800'
                }`}>
                  {product.status}
                </span>

                <span className="text-xs text-muted-foreground">
                  {product._count.images} images
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Pagination */}
      {pages > 1 && (
        <div className="flex justify-center gap-2">
          <button
            onClick={() => setPage(Math.max(1, page - 1))}
            disabled={page === 1}
            className="px-3 py-1 border border-border rounded disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Previous
          </button>

          <span className="px-3 py-1">
            Page {page} of {pages}
          </span>

          <button
            onClick={() => setPage(Math.min(pages, page + 1))}
            disabled={page === pages}
            className="px-3 py-1 border border-border rounded disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next
          </button>
        </div>
      )}

      {products.length === 0 && (
        <div className="text-center py-12">
          <p className="text-muted-foreground">No products found.</p>
        </div>
      )}
    </div>
  )
}
