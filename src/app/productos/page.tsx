"use client";
import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useAdminAuth } from "@/components/AdminAuthProvider";
import { ListaProductos } from "@/components/admin/productos/ListaProductos";
import { FormularioNuevoProducto } from "@/components/admin/productos/FormularioNuevoProducto";
import { EditarProductoDrawer } from "@/components/admin/productos/EditarProductoDrawer";
import {
  Category,
  createProductItem,
  deleteProductItem,
  getProductById,
  listCategories,
  listProducts,
  Product,
  updateProductItem,
  uploadAdminMedia,
} from "@/lib/admin-api";
import { subscribeRealtime } from "@/lib/realtime-events";
import {
  formatProductPrice,
  parseWholeAmount,
  toShippingMethodDrafts,
  parseShippingMethods,
  getProductImages,
} from "@/lib/product-form-utils";
import type { ShippingMethodDraft } from "@/lib/product-form-utils";
export default function ProductosPage() {
  const { token, handleUnauthorized } = useAdminAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");
  const [showCreate, setShowCreate] = useState(false);
  // Create form
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("todo");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("10");
  const [sizes, setSizes] = useState("");
  const [colors, setColors] = useState("");
  const [shippingMethods, setShippingMethods] = useState<ShippingMethodDraft[]>([]);
  const [allowCashOnDelivery, setAllowCashOnDelivery] = useState(true);
  const [publication, setPublication] = useState("draft");
  const [photos, setPhotos] = useState<File[]>([]);
  const [video, setVideo] = useState<File | null>(null);
  const [creating, setCreating] = useState(false);
  // Detail & Edit drawer (GET /products/{id} + PATCH /products/{id})
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editCategory, setEditCategory] = useState("todo");
  const [editPrice, setEditPrice] = useState("");
  const [editStock, setEditStock] = useState("0");
  const [editSizes, setEditSizes] = useState("");
  const [editColors, setEditColors] = useState("");
  const [editShippingMethods, setEditShippingMethods] = useState<ShippingMethodDraft[]>([]);
  const [editAllowCashOnDelivery, setEditAllowCashOnDelivery] = useState(true);
  const [editActive, setEditActive] = useState(false);
  const [editExistingImages, setEditExistingImages] = useState<string[]>([]);
  const [editPhotos, setEditPhotos] = useState<File[]>([]);
  const [editVideo, setEditVideo] = useState<File | null>(null);
  const [editError, setEditError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const editPhotosInputRef = useRef<HTMLInputElement | null>(null);
  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const [productList, categoryList] = await Promise.all([
        listProducts(token, handleUnauthorized),
        listCategories(token, handleUnauthorized).catch(() => [] as Category[]),
      ]);
      setProducts(productList);
      setCategories(categoryList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar productos.");
    } finally {
      setLoading(false);
    }
  }, [token, handleUnauthorized]);
  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => subscribeRealtime(["products", "store_categories"], () => void loadData()), [loadData]);
  const photoPreviews = useMemo(
    () =>
      photos.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      })),
    [photos]
  );
  useEffect(() => {
    return () => {
      photoPreviews.forEach((item) => URL.revokeObjectURL(item.url));
    };
  }, [photoPreviews]);
  const videoPreviewUrl = useMemo(
    () => (video ? URL.createObjectURL(video) : ""),
    [video]
  );
  useEffect(() => {
    return () => {
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    };
  }, [videoPreviewUrl]);
  const editPhotoPreviews = useMemo(
    () =>
      editPhotos.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      })),
    [editPhotos]
  );
  useEffect(() => {
    return () => {
      editPhotoPreviews.forEach((item) => URL.revokeObjectURL(item.url));
    };
  }, [editPhotoPreviews]);
  function formatFileSize(bytes: number): string {
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  function selectPhotos(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    const available = Math.max(0, 10 - photos.length);
    if (selected.length > available) {
      setError("Puedes seleccionar hasta 10 fotografías por producto.");
    } else {
      setError("");
    }
    setPhotos((current) => [...current, ...selected].slice(0, 10));
    event.target.value = "";
  }
  function removePhotoAt(index: number) {
    setPhotos((current) => current.filter((_, idx) => idx !== index));
  }
  function selectVideo(event: ChangeEvent<HTMLInputElement>) {
    setVideo(event.target.files?.[0] ?? null);
  }
  function clearVideo() {
    setVideo(null);
    const input = document.getElementById("product-video") as HTMLInputElement | null;
    if (input) input.value = "";
  }
  async function handleCreateProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    const parsedPrice = parseWholeAmount(price);
    if (parsedPrice === null) {
      setError("El precio debe ser un número entero, sin decimales.");
      return;
    }
    if (photos.length === 0) {
      setError("Selecciona al menos una fotografía para el producto.");
      return;
    }
    const parsedShippingMethods = parseShippingMethods(shippingMethods);
    if (shippingMethods.length === 0 || !parsedShippingMethods) {
      setError("Configura al menos un método de envío completo y con un precio válido.");
      return;
    }
    setCreating(true);
    setError("");
    setNotice("");
    try {
      const uploadedPhotos = [];
      for (const photo of photos) {
        uploadedPhotos.push(await uploadAdminMedia(photo, token, handleUnauthorized));
      }
      const uploadedVideo = video
        ? await uploadAdminMedia(video, token, handleUnauthorized)
        : null;
      const imageUrls = uploadedPhotos.map((item) => item.url);
      await createProductItem(
        {
          name: name.trim(),
          description: description.trim(),
          category,
          price: parsedPrice,
          stock: Number(stock),
          sizes: sizes
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean),
          colors: colors
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean),
          shippingMethods: parsedShippingMethods,
          allowCashOnDelivery,
          imageUrl: imageUrls[0],
          images: imageUrls,
          videoUrl: uploadedVideo?.url ?? "",
          hasVideo: Boolean(uploadedVideo),
          isActive: publication === "published",
        },
        token,
        handleUnauthorized
      );
      setNotice(
        `Producto "${name.trim()}" ${publication === "published" ? "publicado" : "guardado como borrador"} correctamente.`
      );
      setName("");
      setDescription("");
      setCategory("todo");
      setPrice("");
      setStock("10");
      setSizes("");
      setColors("");
      setShippingMethods([]);
      setAllowCashOnDelivery(true);
      setPublication("draft");
      setPhotos([]);
      setVideo(null);
      setShowCreate(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear el producto.");
    } finally {
      setCreating(false);
    }
  }
  async function handleQuickPublication(product: Product, isActive: boolean) {
    if (!token) return;
    setBusyId(product.id);
    setError("");
    setNotice("");
    try {
      await updateProductItem(product.id, { isActive }, token, handleUnauthorized);
      setProducts((current) =>
        current.map((item) => (item.id === product.id ? { ...item, isActive } : item))
      );
      setNotice(`${product.name}: ${isActive ? "publicado" : "guardado como borrador"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar el producto.");
    } finally {
      setBusyId("");
    }
  }
  function closeEditDrawer() {
    setEditingProduct(null);
    setEditExistingImages([]);
    setEditPhotos([]);
    setEditVideo(null);
    setEditError("");
  }
  function selectEditPhotos(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    if (selected.length > 0) {
      setEditPhotos((current) => [...current, ...selected]);
      setEditError("");
    }
    event.target.value = "";
  }
  function removeEditExistingImageAt(index: number) {
    setEditExistingImages((current) => current.filter((_, idx) => idx !== index));
    setEditError("");
  }
  function removeEditNewPhotoAt(index: number) {
    setEditPhotos((current) => current.filter((_, idx) => idx !== index));
    setEditError("");
  }
  function restoreEditExistingImages() {
    if (!editingProduct) return;
    setEditExistingImages(getProductImages(editingProduct));
    setEditError("");
  }
  async function openEditDrawer(product: Product) {
    setEditingProduct(product);
    setEditName(product.name);
    setEditDescription(product.description ?? "");
    setEditCategory(product.category ?? "todo");
    setEditPrice(product.price !== undefined ? String(product.price) : "");
    setEditStock(product.stock !== undefined ? String(product.stock) : "0");
    setEditSizes(Array.isArray(product.sizes) ? product.sizes.join(", ") : "");
    setEditColors(Array.isArray(product.colors) ? product.colors.join(", ") : "");
    setEditShippingMethods(toShippingMethodDrafts(product.shippingMethods));
    setEditAllowCashOnDelivery(product.allowCashOnDelivery !== false);
    setEditActive(Boolean(product.isActive));
    setEditExistingImages(getProductImages(product));
    setEditPhotos([]);
    setEditVideo(null);
    setEditError("");
    if (!token) return;
    setLoadingDetail(true);
    try {
      const detail = await getProductById(product.id, token, handleUnauthorized);
      setEditingProduct(detail);
      setEditName(detail.name ?? product.name);
      setEditDescription(detail.description ?? "");
      setEditCategory(detail.category ?? "todo");
      setEditPrice(detail.price !== undefined ? String(detail.price) : "");
      setEditStock(detail.stock !== undefined ? String(detail.stock) : "0");
      setEditSizes(Array.isArray(detail.sizes) ? detail.sizes.join(", ") : "");
      setEditColors(Array.isArray(detail.colors) ? detail.colors.join(", ") : "");
      setEditShippingMethods(toShippingMethodDrafts(detail.shippingMethods));
      setEditAllowCashOnDelivery(detail.allowCashOnDelivery !== false);
      setEditActive(Boolean(detail.isActive));
      setEditExistingImages(getProductImages(detail));
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "No se pudo consultar el detalle completo del producto.";
      setEditError(message);
      setError(message);
    } finally {
      setLoadingDetail(false);
    }
  }
  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !editingProduct) return;
    const parsedEditPrice = parseWholeAmount(editPrice);
    if (parsedEditPrice === null) {
      setEditError("El precio debe ser un número entero, sin decimales.");
      return;
    }
    const parsedEditShippingMethods = parseShippingMethods(editShippingMethods);
    if (!parsedEditShippingMethods) {
      setEditError("Completa todos los métodos de envío con un precio válido.");
      return;
    }
    setSavingEdit(true);
    setEditError("");
    setError("");
    setNotice("");
    try {
      const payload: Record<string, unknown> = {
        name: editName.trim(),
        description: editDescription.trim(),
        category: editCategory,
        price: parsedEditPrice,
        stock: Number(editStock),
        sizes: editSizes
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean),
        colors: editColors
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean),
        shippingMethods: parsedEditShippingMethods,
        allowCashOnDelivery: editAllowCashOnDelivery,
        isActive: editActive,
      };
      const originalImages = getProductImages(editingProduct);
      const existingChanged =
        editExistingImages.length !== originalImages.length ||
        editExistingImages.some((url, idx) => url !== originalImages[idx]);
      if (existingChanged || editPhotos.length > 0) {
        const uploadedUrls: string[] = [];
        for (const file of editPhotos) {
          const uploaded = await uploadAdminMedia(file, token, handleUnauthorized);
          uploadedUrls.push(uploaded.url);
        }
        const finalImages = [...editExistingImages, ...uploadedUrls];
        payload.images = finalImages;
        payload.imageUrl = finalImages[0] ?? "";
      }
      if (editVideo) {
        const uploadedVid = await uploadAdminMedia(editVideo, token, handleUnauthorized);
        payload.videoUrl = uploadedVid.url;
        payload.hasVideo = true;
      }
      await updateProductItem(editingProduct.id, payload, token, handleUnauthorized);
      setNotice(`Producto "${editName.trim()}" actualizado correctamente.`);
      closeEditDrawer();
      await loadData();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "No se pudo actualizar el producto.";
      setEditError(message);
      setError(message);
    } finally {
      setSavingEdit(false);
    }
  }
  async function handleDeleteProduct(product: Product) {
    if (!token) return;
    setBusyId(product.id);
    setError("");
    setNotice("");
    try {
      await deleteProductItem(product.id, token, handleUnauthorized);
      setProducts((current) => current.filter((item) => item.id !== product.id));
      if (editingProduct?.id === product.id) closeEditDrawer();
      setNotice(`Producto "${product.name}" eliminado.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar el producto.");
    } finally {
      setBusyId("");
    }
  }
  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of categories) {
      map.set(item.id, item.name);
    }
    return map;
  }, [categories]);
  const getCategoryLabel = useCallback(
    (categoryValue?: string) => {
      const trimmed = categoryValue?.trim();
      if (!trimmed || trimmed.toLowerCase() === "todo") {
        return "Sin categoría";
      }
      const matched = categoryNameById.get(trimmed);
      if (matched) return matched;
      const looksLikeId =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed) ||
        (/^[a-zA-Z0-9_-]{16,}$/.test(trimmed) && !trimmed.includes(" "));
      return looksLikeId ? "Categoría no encontrada" : trimmed;
    },
    [categoryNameById]
  );
  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((item) => {
      if (statusFilter === "published" && !item.isActive) return false;
      if (statusFilter === "draft" && item.isActive) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        getCategoryLabel(item.category).toLowerCase().includes(q) ||
        (item.category ?? "").toLowerCase().includes(q)
      );
    });
  }, [products, search, statusFilter, getCategoryLabel]);
  return (
    <AdminShell
      title="Productos"
      subtitle="Crea productos, consulta su detalle, actualiza precios o multimedia y controla su publicación en la tienda."
      actions={
        <button
          type="button"
          className="button-primary"
          onClick={() => setShowCreate((prev) => !prev)}
        >
          <Plus size={15} />
          <span>{showCreate ? "Cerrar formulario" : "Nuevo producto"}</span>
        </button>
      }
    >
      {error && (
        <p className="message error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="message success" role="status">
          {notice}
        </p>
      )}
      {showCreate && (
        <FormularioNuevoProducto
          categories={categories}
          name={name} setName={setName}
          description={description} setDescription={setDescription}
          category={category} setCategory={setCategory}
          price={price} setPrice={setPrice}
          stock={stock} setStock={setStock}
          sizes={sizes} setSizes={setSizes}
          colors={colors} setColors={setColors}
          shippingMethods={shippingMethods} setShippingMethods={setShippingMethods}
          allowCashOnDelivery={allowCashOnDelivery} setAllowCashOnDelivery={setAllowCashOnDelivery}
          publication={publication} setPublication={setPublication}
          photos={photos} photoPreviews={photoPreviews}
          selectPhotos={selectPhotos} removePhotoAt={removePhotoAt} onClearPhotos={() => setPhotos([])}
          formatFileSize={formatFileSize}
          video={video} videoPreviewUrl={videoPreviewUrl}
          selectVideo={selectVideo} clearVideo={clearVideo}
          creating={creating}
          onSubmit={handleCreateProduct}
          onCancel={() => setShowCreate(false)}
        />
      )}
      <ListaProductos
        products={products}
        filteredProducts={filteredProducts}
        loading={loading}
        search={search}
        onSearchChange={setSearch}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        onCreate={() => setShowCreate(true)}
        getCategoryLabel={getCategoryLabel}
        formatProductPrice={formatProductPrice}
        busyId={busyId}
        onQuickPublication={handleQuickPublication}
        onOpenEdit={openEditDrawer}
        onDelete={handleDeleteProduct}
      />
      {editingProduct && (
        <EditarProductoDrawer
          editingProduct={editingProduct}
          categories={categories}
          loadingDetail={loadingDetail}
          editError={editError}
          onClearError={() => setEditError("")}
          editName={editName} setEditName={setEditName}
          editDescription={editDescription} setEditDescription={setEditDescription}
          editCategory={editCategory} setEditCategory={setEditCategory}
          editPrice={editPrice} setEditPrice={setEditPrice}
          editStock={editStock} setEditStock={setEditStock}
          editSizes={editSizes} setEditSizes={setEditSizes}
          editColors={editColors} setEditColors={setEditColors}
          editShippingMethods={editShippingMethods} setEditShippingMethods={setEditShippingMethods}
          editAllowCashOnDelivery={editAllowCashOnDelivery} setEditAllowCashOnDelivery={setEditAllowCashOnDelivery}
          editActive={editActive} setEditActive={setEditActive}
          editExistingImages={editExistingImages} editPhotoPreviews={editPhotoPreviews}
          originalImageCount={getProductImages(editingProduct).length}
          editPhotosInputRef={editPhotosInputRef}
          restoreEditExistingImages={restoreEditExistingImages}
          selectEditPhotos={selectEditPhotos}
          removeEditExistingImageAt={removeEditExistingImageAt}
          removeEditNewPhotoAt={removeEditNewPhotoAt}
          formatFileSize={formatFileSize}
          editVideo={editVideo} setEditVideo={setEditVideo}
          savingEdit={savingEdit}
          onSubmit={handleSaveEdit}
          onClose={closeEditDrawer}
        />
      )}
    </AdminShell>
  );
}