
"use strict";

/* =========================================
   OMAR WEBSITE - SUPABASE STORE ENGINE
========================================= */

const CONFIG = {
    table: "store_products",
    currency: "ج.م",
    currencyLocale: "ar-EG",
    cartKey: "omar_website_cart_v1",
    fallbackImage:
        "https://placehold.co/600x500/f5f3ed/172235?text=OMAR+WEBSITE"
};

/* =========================================
   STATE
========================================= */

const state = {
    products: [],
    cart: loadCart(),
    category: "الكل",
    search: "",
    sort: "default",
    loading: false,
    adminSession: false
};

const $ = selector => document.querySelector(selector);

const elements = {
    grid: $("#products-grid"),
    categories: $("#categories"),
    search: $("#search-input"),
    searchBox: $("#search-box"),
    searchToggle: $("#search-toggle"),
    sort: $("#sort-select"),
    count: $("#products-count"),
    empty: $("#empty-message"),

    cart: $("#cart-drawer"),
    overlay: $("#overlay"),
    cartItems: $("#cart-items"),
    cartCount: $("#cart-count"),
    total: $("#cart-total"),

    checkout: $("#checkout-modal"),
    checkoutForm: $("#checkout-form"),

    toast: $("#toast"),

    productForm: $("#productForm"),
    editId: $("#editId"),
    productName: $("#productName"),
    productPrice: $("#productPrice"),
    productCategory: $("#productCategory"),
    productImage: $("#productImage"),
    productDescription: $("#productDescription"),
    saveProduct: $("#saveProduct"),
    cancelEdit: $("#cancelEdit"),
    adminProducts: $("#adminProducts")
};

/* =========================================
   INITIALIZATION
========================================= */

document.addEventListener("DOMContentLoaded", initialize);

async function initialize() {

    if (!window.supabase || !window.supabaseClient) {
        showToast("تعذر تحميل مكتبة Supabase");
        return;
    }

    if (!elements.productForm || !elements.grid) {
        console.error("Required HTML elements are missing.");
        return;
    }

    bindEvents();

    renderCart();

    await loadProducts();
}

/* =========================================
   HELPERS
========================================= */

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function formatPrice(value) {
    return new Intl.NumberFormat(CONFIG.currencyLocale)
        .format(Number(value) || 0) + " " + CONFIG.currency;
}

function safeImageUrl(value) {

    if (!value) return "";

    try {
        const url = new URL(value);

        if (!["http:", "https:"].includes(url.protocol)) {
            return "";
        }

        return url.href;

    } catch {
        return "";
    }
}

function showToast(message) {

    if (!elements.toast) return;

    elements.toast.textContent = message;
    elements.toast.classList.add("show");

    clearTimeout(showToast.timer);

    showToast.timer = setTimeout(() => {
        elements.toast.classList.remove("show");
    }, 3000);
}

function setLoading(element, message) {

    if (element) {
        element.innerHTML = `
            <p class="loading">${escapeHTML(message)}</p>
        `;
    }
}

/* =========================================
   PRODUCT NORMALIZATION
========================================= */

function normalizeProduct(product) {

    if (!product) return null;

    const name = String(product.name || "").trim();
    const category = String(product.category || "").trim();
    const price = Number(product.price);

    if (
        !name ||
        !category ||
        !Number.isFinite(price) ||
        price < 0
    ) {
        return null;
    }

    return {
        id: String(product.id),
        name,
        category,
        price,
        oldPrice: Number(product.old_price ?? product.oldPrice) || 0,
        image: safeImageUrl(
            product.image_url || product.image || ""
        ),
        description: String(product.description || ""),
        stock: Math.max(0, Number(product.stock) || 0)
    };
}

function toDatabaseProduct(product) {

    return {
        name: product.name,
        description: product.description,
        price: product.price,
        old_price: product.oldPrice || 0,
        image_url: product.image || null,
        category: product.category,
        stock: product.stock ?? 0
    };
}

/* =========================================
   CART STORAGE
========================================= */

function loadCart() {

    try {
        const saved = JSON.parse(
            localStorage.getItem(CONFIG.cartKey) || "[]"
        );

        if (!Array.isArray(saved)) return [];

        return saved
            .map(item => ({
                id: String(item.id),
                quantity: Number(item.quantity)
            }))
            .filter(item =>
                item.id &&
                Number.isInteger(item.quantity) &&
                item.quantity > 0
            );

    } catch (error) {
        console.error("Cart loading error:", error);
        return [];
    }
}

function saveCart() {

    try {
        localStorage.setItem(
            CONFIG.cartKey,
            JSON.stringify(state.cart)
        );

        return true;

    } catch (error) {
        console.error(error);
        showToast("تعذر حفظ سلة المشتريات");
        return false;
    }
}

/* =========================================
   SUPABASE - LOAD PRODUCTS
========================================= */

async function loadProducts() {

    state.loading = true;

    setLoading(elements.grid, "جاري تحميل المنتجات...");
    setLoading(elements.adminProducts, "جاري تحميل المنتجات...");

    try {

        const { data, error } = await supabaseClient
            .from(CONFIG.table)
            .select("*")
            .order("created_at", { ascending: false });

        if (error) throw error;

        state.products = (data || [])
            .map(normalizeProduct)
            .filter(Boolean);

        const validIds = new Set(
            state.products.map(product => product.id)
        );

        state.cart = state.cart.filter(item =>
            validIds.has(item.id)
        );

        saveCart();

        renderAll();

    } catch (error) {

        console.error("Supabase loading error:", error);

        state.products = [];

        renderAll();

        showToast(
            "تعذر تحميل المنتجات: " + error.message
        );

    } finally {
        state.loading = false;
    }
}

/* =========================================
   RENDER ALL
========================================= */

function renderAll() {

    renderCategories();
    renderProducts();
    renderAdminProducts();
    renderCart();
}

/* =========================================
   CATEGORIES
========================================= */

function renderCategories() {

    const categories = [
        "الكل",
        ...new Set(
            state.products.map(product => product.category)
        )
    ];

    if (!categories.includes(state.category)) {
        state.category = "الكل";
    }

    elements.categories.innerHTML = categories
        .map(category => `
            <button
                class="category-btn ${
                    category === state.category ? "active" : ""
                }"
                data-category="${escapeHTML(category)}">

                ${escapeHTML(category)}

            </button>
        `).join("");
}

/* =========================================
   FILTER AND SORT
========================================= */

function getFilteredProducts() {

    let result = state.products.filter(product => {

        const matchesCategory =
            state.category === "الكل" ||
            product.category === state.category;

        const term = state.search.toLowerCase();

        const searchableText = `
            ${product.name}
            ${product.category}
            ${product.description}
        `.toLowerCase();

        return matchesCategory &&
            searchableText.includes(term);
    });

    switch (state.sort) {

        case "low":
            result.sort((a, b) => a.price - b.price);
            break;

        case "high":
            result.sort((a, b) => b.price - a.price);
            break;

        case "name":
            result.sort((a, b) =>
                a.name.localeCompare(b.name, "ar")
            );
            break;
    }

    return result;
}

/* =========================================
   RENDER PRODUCTS
========================================= */

function renderProducts() {

    const products = getFilteredProducts();

    elements.count.textContent =
        `عدد المنتجات: ${products.length}`;

    elements.empty.classList.toggle(
        "hidden",
        products.length !== 0
    );

    elements.grid.innerHTML = products.map(product => {

        const image = escapeHTML(
            product.image || CONFIG.fallbackImage
        );

        const oldPrice =
            product.oldPrice > product.price
                ? `<span class="old-price">
                    ${formatPrice(product.oldPrice)}
                   </span>`
                : "";

        return `
            <article class="product-card">

                <div class="product-image">

                    <img
                        src="${image}"
                        alt="${escapeHTML(product.name)}"
                        loading="lazy"
                        onerror="this.onerror=null;this.src='${CONFIG.fallbackImage}'">

                </div>

                <div class="product-info">

                    <span class="product-category">
                        ${escapeHTML(product.category)}
                    </span>

                    <h3>${escapeHTML(product.name)}</h3>

                    <p class="product-description">
                        ${escapeHTML(product.description)}
                    </p>

                    <div class="product-bottom">

                        <div class="product-price">
                            ${formatPrice(product.price)}
                            ${oldPrice}
                        </div>

                        <button
                            class="add-btn"
                            data-add="${escapeHTML(product.id)}"
                            ${product.stock <= 0 ? "disabled" : ""}>

                            ${product.stock <= 0
                                ? "غير متوفر"
                                : "أضف للسلة"}

                        </button>

                    </div>

                </div>

            </article>
        `;

    }).join("");
}

/* =========================================
   ADMIN - RENDER
========================================= */

function renderAdminProducts() {

    if (!state.products.length) {

        elements.adminProducts.innerHTML = `
            <p class="admin-empty">
                لا توجد منتجات حاليًا.
            </p>
        `;

        return;
    }

    elements.adminProducts.innerHTML =
        state.products.map(product => `

            <div class="admin-item">

                <div class="admin-item-info">

                    <strong>
                        ${escapeHTML(product.name)}
                    </strong>

                    <br>

                    <small>
                        ${escapeHTML(product.category)}
                        — ${formatPrice(product.price)}
                        — المخزون: ${product.stock}
                    </small>

                </div>

                <div>

                    <button
                        type="button"
                        class="edit-btn"
                        data-edit="${escapeHTML(product.id)}">

                        تعديل

                    </button>

                    <button
                        type="button"
                        data-delete="${escapeHTML(product.id)}">

                        حذف

                    </button>

                </div>

            </div>

        `).join("");
}

/* =========================================
   ADMIN AUTHENTICATION
========================================= */

async function ensureAdminSession() {

    const { data: sessionData, error: sessionError } =
        await supabaseClient.auth.getSession();

    if (sessionError) throw sessionError;

    if (sessionData.session) {
        return true;
    }

    const email = prompt("أدخل بريد حساب الإدارة:");

    if (!email) return false;

    const password = prompt("أدخل كلمة مرور حساب الإدارة:");

    if (!password) return false;

    const { data, error } =
        await supabaseClient.auth.signInWithPassword({
            email: email.trim(),
            password
        });

    if (error) {
        throw error;
    }

    if (!data.session) {
        throw new Error("لم يتم تسجيل الدخول");
    }

    return true;
}

/* =========================================
   ADMIN - SAVE PRODUCT
========================================= */

async function saveProduct(event) {

    event.preventDefault();

    const editId = elements.editId.value;

    const name = elements.productName.value.trim();
    const category = elements.productCategory.value.trim();
    const price = Number(elements.productPrice.value);
    const imageValue = elements.productImage.value.trim();
    const description = elements.productDescription.value.trim();

    if (
        !name ||
        !category ||
        !Number.isFinite(price) ||
        price < 0
    ) {
        showToast("يرجى مراجعة بيانات المنتج");
        return;
    }

    const image = imageValue
        ? safeImageUrl(imageValue)
        : "";

    if (imageValue && !image) {
        showToast("رابط الصورة غير صالح");
        return;
    }

    const existingProduct = editId
        ? state.products.find(item => item.id === editId)
        : null;

    if (editId && !existingProduct) {
        showToast("المنتج غير موجود");
        return;
    }

    const product = {
        name,
        category,
        price,
        image,
        description,
        oldPrice: existingProduct?.oldPrice || 0,
        stock: existingProduct?.stock ?? 0
    };

    try {

        const authorized = await ensureAdminSession();

        if (!authorized) return;

        elements.saveProduct.disabled = true;
        elements.saveProduct.textContent = "جاري الحفظ...";

        let query;

        if (editId) {

            query = supabaseClient
                .from(CONFIG.table)
                .update(toDatabaseProduct(product))
                .eq("id", editId);

        } else {

            query = supabaseClient
                .from(CONFIG.table)
                .insert(toDatabaseProduct(product));

        }

        const { error } = await query;

        if (error) throw error;

        resetProductForm();

        await loadProducts();

        showToast(
            editId
                ? "تم تعديل المنتج بنجاح"
                : "تمت إضافة المنتج بنجاح"
        );

    } catch (error) {

        console.error("Product saving error:", error);

        showToast("تعذر حفظ المنتج: " + error.message);

    } finally {

        elements.saveProduct.disabled = false;

        elements.saveProduct.textContent =
            elements.editId.value
                ? "حفظ التعديلات"
                : "إضافة المنتج";
    }
}

/* =========================================
   ADMIN - EDIT PRODUCT
========================================= */

function editProduct(id) {

    const product = state.products.find(
        item => item.id === String(id)
    );

    if (!product) return;

    elements.editId.value = product.id;
    elements.productName.value = product.name;
    elements.productPrice.value = product.price;
    elements.productCategory.value = product.category;
    elements.productImage.value = product.image || "";
    elements.productDescription.value =
        product.description || "";

    elements.saveProduct.textContent = "حفظ التعديلات";

    elements.productForm.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
}

/* =========================================
   ADMIN - DELETE PRODUCT
========================================= */

async function deleteProduct(id) {

    id = String(id);

    const product = state.products.find(
        item => item.id === id
    );

    if (!product) return;

    if (!confirm(
        `هل تريد حذف المنتج "${product.name}"؟`
    )) {
        return;
    }

    try {

        const authorized = await ensureAdminSession();

        if (!authorized) return;

        const { error } = await supabaseClient
            .from(CONFIG.table)
            .delete()
            .eq("id", id);

        if (error) throw error;

        state.cart = state.cart.filter(
            item => item.id !== id
        );

        saveCart();

        if (elements.editId.value === id) {
            resetProductForm();
        }

        await loadProducts();

        showToast("تم حذف المنتج بنجاح");

    } catch (error) {

        console.error("Delete error:", error);

        showToast("تعذر حذف المنتج: " + error.message);
    }
}

/* =========================================
   ADMIN - RESET FORM
========================================= */

function resetProductForm() {

    elements.productForm.reset();

    elements.editId.value = "";

    elements.saveProduct.textContent = "إضافة المنتج";
}

/* =========================================
   SHOPPING CART
========================================= */

function addToCart(id) {

    id = String(id);

    const product = state.products.find(
        item => item.id === id
    );

    if (!product) return;

    if (product.stock <= 0) {
        showToast("المنتج غير متوفر حاليًا");
        return;
    }

    const existing = state.cart.find(
        item => item.id === id
    );

    if (existing) {

        if (existing.quantity >= product.stock) {
            showToast("لا توجد كمية إضافية متاحة");
            return;
        }

        existing.quantity++;

    } else {

        state.cart.push({
            id,
            quantity: 1
        });

    }

    saveCart();
    renderCart();

    showToast("تمت إضافة المنتج إلى السلة");
}

function changeQuantity(id, amount) {

    id = String(id);

    const item = state.cart.find(
        product => product.id === id
    );

    const product = state.products.find(
        product => product.id === id
    );

    if (!item || !product) return;

    const nextQuantity = item.quantity + amount;

    if (nextQuantity <= 0) {
        removeFromCart(id);
        return;
    }

    if (nextQuantity > product.stock) {
        showToast("الكمية المطلوبة غير متاحة");
        return;
    }

    item.quantity = nextQuantity;

    saveCart();
    renderCart();
}

function removeFromCart(id) {

    id = String(id);

    state.cart = state.cart.filter(
        item => item.id !== id
    );

    saveCart();
    renderCart();

    showToast("تم حذف المنتج من السلة");
}

function getCartProducts() {

    return state.cart.map(item => {

        const product = state.products.find(
            product => product.id === item.id
        );

        return product
            ? {
                ...product,
                quantity: item.quantity
            }
            : null;

    }).filter(Boolean);
}

function calculateTotal() {

    return getCartProducts().reduce(
        (sum, product) =>
            sum + product.price * product.quantity,
        0
    );
}

/* =========================================
   RENDER CART
========================================= */

function renderCart() {

    const products = getCartProducts();

    const count = products.reduce(
        (sum, item) => sum + item.quantity,
        0
    );

    elements.cartCount.textContent = count;

    elements.cartItems.innerHTML 
