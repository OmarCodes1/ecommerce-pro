
"use strict";

/* =========================================
   OMAR WEBSITE - UNIFIED STORE ENGINE
========================================= */

const CONFIG = {
    currency: "ج.م",
    productsKey: "omar_website_products",
    cartKey: "omar_website_cart_v1",
    currencyLocale: "ar-EG"
};

/* =========================================
   STATE
========================================= */

const state = {
    products: [],
    cart: loadCart(),
    category: "الكل",
    search: "",
    sort: "default"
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

function createId() {
    return "product-" +
        Date.now().toString(36) + "-" +
        Math.random().toString(36).slice(2, 9);
}

function safeImageUrl(value) {
    if (!value) return "";

    try {
        const url = new URL(value, window.location.href);

        if (
            url.protocol !== "http:" &&
            url.protocol !== "https:"
        ) {
            return "";
        }

        return url.href;
    } catch {
        return "";
    }
}

function normalizeProduct(product, index = 0) {
    if (!product || typeof product !== "object") {
        return null;
    }

    const name = String(product.name ?? "").trim();
    const category = String(product.category ?? "").trim();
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
        id: String(product.id ?? `legacy-${index}`),
        name,
        price,
        category,
        image: safeImageUrl(product.image || ""),
        description: String(product.description ?? ""),
        oldPrice: Number.isFinite(Number(product.oldPrice))
            ? Number(product.oldPrice)
            : 0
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
        console.error("Cart saving error:", error);
        showToast("تعذر حفظ السلة في المتصفح");
        return false;
    }
}

/* =========================================
   PRODUCTS STORAGE
========================================= */

function saveProducts() {
    try {
        localStorage.setItem(
            CONFIG.productsKey,
            JSON.stringify(state.products)
        );

        renderAll();

        return true;

    } catch (error) {
        console.error("Products saving error:", error);

        showToast("تعذر حفظ المنتجات. تحقق من مساحة التخزين.");
        return false;
    }
}

/*
   تحميل المنتجات:

   1. localStorage هو المصدر الأساسي.
   2. products.json يستخدم مرة واحدة عند عدم وجود
      بيانات محفوظة.
   3. بعد أول حفظ لن يتم استبدال المنتجات بتلك
      الموجودة في products.json.
*/

async function loadProducts() {
    try {
        const saved = localStorage.getItem(CONFIG.productsKey);

        if (saved !== null) {
            const data = JSON.parse(saved);

            if (!Array.isArray(data)) {
                throw new Error("Invalid saved products");
            }

            state.products = data
                .map((product, index) =>
                    normalizeProduct(product, index)
                )
                .filter(Boolean);

        } else {
            let initialProducts = [];

            try {
                const response = await fetch("./products.json");

                if (response.ok) {
                    const data = await response.json();

                    if (Array.isArray(data)) {
                        initialProducts = data
                            .map((product, index) =>
                                normalizeProduct(product, index)
                            )
                            .filter(Boolean);
                    }
                }
            } catch (error) {
                console.warn(
                    "Initial products file unavailable:",
                    error
                );
            }

            state.products = initialProducts;

            // إنشاء مصدر البيانات الموحد لأول مرة.
            try {
                localStorage.setItem(
                    CONFIG.productsKey,
                    JSON.stringify(state.products)
                );
            } catch (error) {
                console.error("Initial storage error:", error);
            }
        }

        // توحيد أنواع المعرفات وحذف المنتجات
        // غير الموجودة من السلة.
        const validIds = new Set(
            state.products.map(product => product.id)
        );

        state.cart = state.cart.filter(item =>
            validIds.has(item.id)
        );

        saveCart();
        renderAll();

    } catch (error) {
        console.error("Products loading error:", error);

        state.products = [];

        renderAll();

        showToast("تعذر قراءة بيانات المنتجات المحفوظة");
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

    elements.categories.innerHTML = categories.map(category => `
        <button
            class="category-btn ${
                category === state.category ? "active" : ""
            }"
            data-category="${escapeHTML(category)}">

            ${escapeHTML(category)}

        </button>
    `).join("");
}

elements.categories.addEventListener("click", event => {
    const button = event.target.closest("[data-category]");

    if (!button) return;

    state.category = button.dataset.category;

    renderCategories();
    renderProducts();
});

/* =========================================
   FILTER & SORT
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

        const matchesSearch =
            searchableText.includes(term);

        return matchesCategory && matchesSearch;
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
            product.image ||
            "https://placehold.co/600x500/f5f3ed/172235?text=OMAR+WEBSITE"
        );

        const oldPrice = product.oldPrice > product.price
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
                        onerror="this.onerror=null;this.src='https://placehold.co/600x500/f5f3ed/172235?text=OMAR+WEBSITE'">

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
                            data-add="${escapeHTML(product.id)}">

                            أضف للسلة

                        </button>

                    </div>

                </div>

            </article>
        `;
    }).join("");
}

elements.grid.addEventListener("click", event => {
    const button = event.target.closest("[data-add]");

    if (!button) return;

    addToCart(button.dataset.add);
});

elements.search.addEventListener("input", event => {
    state.search = event.target.value.trim();

    renderProducts();
});

elements.sort.addEventListener("change", event => {
    state.sort = event.target.value;

    renderProducts();
});

/* =========================================
   SEARCH BUTTON
========================================= */

elements.searchToggle.addEventListener("click", () => {
    elements.search.focus();

    elements.search.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
});

/* =========================================
   ADMIN - RENDER
========================================= */

function renderAdminProducts() {

    if (!state.products.length) {
        elements.adminProducts.innerHTML = `
            <p class="admin-empty">
                لا توجد منتجات حاليًا.
                أضف أول منتج من النموذج أعلاه.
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
   ADMIN - ADD & EDIT
========================================= */

elements.productForm.addEventListener("submit", event => {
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
        ? state.products.find(
            product => product.id === editId
        )
        : null;

    if (editId && !existingProduct) {
        showToast("المنتج المطلوب تعديله غير موجود");
        resetProductForm();
        return;
    }

    const product = {
        id: editId || createId(),
        name,
        price,
        category,
        image,
        description,
        oldPrice: existingProduct
            ? existingProduct.oldPrice
            : 0
    };

    if (editId) {

        state.products = state.products.map(item =>
            item.id === editId ? product : item
        );

    } else {

        state.products.push(product);

    }

    if (!saveProducts()) return;

    resetProductForm();

    showToast(
        editId
            ? "تم تعديل المنتج بنجاح"
            : "تمت إضافة المنتج بنجاح"
    );

    // الانتقال إلى المتجر لرؤية التحديث.
    elements.grid.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
});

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

    elements.productName.focus();
}

/* =========================================
   ADMIN - DELETE PRODUCT
========================================= */

function deleteProduct(id) {
    id = String(id);

    const product = state.products.find(
        item => item.id === id
    );

    if (!product) return;

    if (!confirm(
        `هل أنت متأكد من حذف المنتج "${product.name}"؟`
    )) {
        return;
    }

    state.products = state.products.filter(
        item => item.id !== id
    );

    // حذف المنتج من السلة أيضًا.
    state.cart = state.cart.filter(
        item => item.id !== id
    );

    if (elements.editId.value === id) {
        resetProductForm();
    }

    saveProducts();
    saveCart();

    showToast("تم حذف المنتج بنجاح");
}

/* =========================================
   ADMIN - BUTTON EVENTS
========================================= */

elements.adminProducts.addEventListener("click", event => {

    const editButton = event.target.closest("[data-edit]");
    const deleteButton = event.target.closest("[data-delete]");

    if (editButton) {
        editProduct(editButton.dataset.edit);
    }

    if (deleteButton) {
        deleteProduct(deleteButton.dataset.delete);
    }
});

/* =========================================
   ADMIN - RESET FORM
========================================= */

function resetProductForm() {
    elements.productForm.reset();

    elements.editId.value = "";

    elements.saveProduct.textContent = "إضافة المنتج";
}

elements.cancelEdit.addEventListener(
    "click",
    resetProductForm
);

/* =========================================
   SHOPPING CART
========================================= */

function addToCart(id) {
    id = String(id);

    const product = state.products.find(
        item => item.id === id
    );

    if (!product) return;

    const existing = state.cart.find(
        item => item.id === id
    );

    if (existing) {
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

    if (!item) return;

    item.quantity += amount;

    if (item.quantity <= 0) {
        removeFromCart(id);
        return;
    }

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

    elements.cartItems.innerHTML = products.length
        ? products.map(product => `

            <div class="cart-item">

                <img
                    src="${escapeHTML(
                        product.image ||
                        "https://placehold.co/100x100"
                    )}"
                    alt="${escapeHTML(product.name)}"
                    onerror="this.onerror=null;this.src='https://placehold.co/100x100'">

      
