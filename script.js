
"use strict";

/* =================================
   OMAR WEBSITE - STORE ENGINE
================================= */

const CONFIG = {
    currency: "ج.م",
    storageKey: "omar_website_cart_v1",
    whatsapp: "",
    currencyLocale: "ar-EG"
};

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
    toast: $("#toast")
};

/* =================================
   HELPERS
================================= */

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function formatPrice(value) {
    return new Intl.NumberFormat(CONFIG.currencyLocale).format(value)
        + " " + CONFIG.currency;
}

function loadCart() {
    try {
        const saved = JSON.parse(
            localStorage.getItem(CONFIG.storageKey) || "[]"
        );

        if (!Array.isArray(saved)) return [];

        return saved.filter(item =>
            Number.isInteger(item.id) &&
            Number.isInteger(item.quantity) &&
            item.quantity > 0
        );
    } catch {
        return [];
    }
}

function saveCart() {
    localStorage.setItem(
        CONFIG.storageKey,
        JSON.stringify(state.cart)
    );
}

/* =================================
   LOAD PRODUCTS
================================= */

async function loadProducts() {
    try {
        const response = await fetch("./products.json");

        if (!response.ok) {
            throw new Error("Products loading error");
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
            throw new Error("Invalid products format");
        }

        state.products = data.filter(product =>
            Number.isInteger(product.id) &&
            typeof product.name === "string" &&
            typeof product.category === "string" &&
            Number.isFinite(product.price) &&
            product.price >= 0
        );

        state.cart = state.cart.filter(item =>
            state.products.some(product => product.id === item.id)
        );

        saveCart();

        renderCategories();
        renderProducts();
        renderCart();

    } catch (error) {
        console.error(error);

        elements.grid.innerHTML =
            "<p class='loading'>تعذر تحميل المنتجات. تأكد من تشغيل Live Server.</p>";
    }
}

/* =================================
   CATEGORIES
================================= */

function renderCategories() {
    const categories = [
        "الكل",
        ...new Set(state.products.map(p => p.category))
    ];

    elements.categories.innerHTML = categories.map(category => `
        <button
            class="category-btn ${category === state.category ? "active" : ""}"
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

/* =================================
   PRODUCT FILTER & SORT
================================= */

function getFilteredProducts() {
    let result = state.products.filter(product => {
        const matchesCategory =
            state.category === "الكل" ||
            product.category === state.category;

        const term = state.search.toLowerCase();

        const matchesSearch =
            `${product.name} ${product.category} ${product.description || ""}`
                .toLowerCase()
                .includes(term);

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

/* =================================
   RENDER PRODUCTS
================================= */

function renderProducts() {
    const products = getFilteredProducts();

    elements.count.textContent =
        `عدد المنتجات: ${products.length}`;

    elements.empty.classList.toggle(
        "hidden",
        products.length !== 0
    );

    elements.grid.innerHTML = products.map(product => `
        <article class="product-card">

            <div class="product-image">
                <img
                    src="${escapeHTML(product.image || "")}"
                    alt="${escapeHTML(product.name)}"
                    loading="lazy"
                    onerror="this.src='https://placehold.co/600x500/f5f3ed/172235?text=OMAR+WEBSITE'">
            </div>

            <div class="product-info">

                <span class="product-category">
                    ${escapeHTML(product.category)}
                </span>

                <h3>${escapeHTML(product.name)}</h3>

                <p class="product-description">
                    ${escapeHTML(product.description || "")}
                </p>

                <div class="product-bottom">

                    <div class="product-price">
                        ${formatPrice(product.price)}
                        ${product.oldPrice > product.price
                            ? `<span class="old-price">${formatPrice(product.oldPrice)}</span>`
                            : ""}
                    </div>

                    <button class="add-btn" data-add="${product.id}">
                        أضف للسلة
                    </button>

                </div>

            </div>

        </article>
    `).join("");
}

elements.grid.addEventListener("click", event => {
    const button = event.target.closest("[data-add]");

    if (!button) return;

    addToCart(Number(button.dataset.add));
});

elements.search.addEventListener("input", event => {
    state.search = event.target.value.trim();
    renderProducts();
});

elements.sort.addEventListener("change", event => {
    state.sort = event.target.value;
    renderProducts();
});

/* =================================
   SHOPPING CART
================================= */

function addToCart(id) {
    const product = state.products.find(p => p.id === id);

    if (!product) return;

    const existing = state.cart.find(item => item.id === id);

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
    const item = state.cart.find(p => p.id === id);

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
    state.cart = state.cart.filter(item => item.id !== id);

    saveCart();
    renderCart();

    showToast("تم حذف المنتج");
}

function getCartProducts() {
    return state.cart.map(item => {
        const product = state.products.find(p => p.id === item.id);

        return product ? {
            ...product,
            quantity: item.quantity
        } : null;
    }).filter(Boolean);
}

function calculateTotal() {
    return getCartProducts().reduce(
        (sum, product) =>
            sum + product.price * product.quantity,
        0
    );
}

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

                <img src="${escapeHTML(product.image || "")}"
                     alt="${escapeHTML(product.name)}">

                <div>
                    <h4>${escapeHTML(product.name)}</h4>
                    <p>${formatPrice(product.price)}</p>

                    <div class="quantity-controls">
                        <button data-change="${product.id}" data-amount="1">+</button>
                        <span>${product.quantity}</span>
                        <button data-change="${product.id}" data-amount="-1">−</button>
                    </div>
                </div>

                <button class="remove-btn"
                        data-remove="${product.id}">
                    حذف
                </button>

            </div>
        `).join("")
        : "<p class='loading'>سلة المشتريات فارغة.</p>";

    elements.total.textContent = formatPrice(calculateTotal());
}

elements.cartItems.addEventListener("click", event => {
    const change = event.target.closest("[data-change]");
    const remove = event.target.closest("[data-remove]");

    if (change) {
        changeQuantity(
            Number(change.dataset.change),
            Number(change.dataset.amount)
        );
    }

    if (remove) {
        removeFromCart(Number(remove.dataset.remove));
    }
});

/* =================================
   DRAWER
================================= */

function openCart() {
    elements.cart.classList.add("open");
    elements.overlay.classList.remove("hidden");

    elements.cart.setAttribute("aria-hidden", "false");
}

function closeCart() {
    elements.cart.classList.remove("open");
    elements.overlay.classList.add("hidden");

    elements.cart.setAttribute("aria-hidden", "true");
}

$("#cart-open").addEventListener("click", openCart);
$("#cart-close").addEventListener("click", closeCart);

elements.overlay.addEventListener("click", () => {
    closeCart();
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        closeCart();
        elements.checkout.classList.add("hidden");
    }
});

/* =================================
   CHECKOUT
================================= */

function openCheckout() {
    if (!state.cart.length) {
        showToast("السلة فارغة");
        return;
    }

    elements.checkout.classList.remove("hidden");
}

$("#checkout-open").addEventListener("click", openCheckout);

$("#checkout-close").addEventListener("click", () => {
    elements.checkout.classList.add("hidden");
});

elements.checkout.addEventListener("click", event => {
    if (event.target === elements.checkout) {
        elements.checkout.classList.add("hidden");
    }
});

elements.checkoutForm.addEventListener("submit", async event => {
    event.preventDefault();

    const form = new FormData(elements.checkoutForm);

    const order = {
        customer: {
            name: form.get("name").trim(),
            phone: form.get("phone").trim(),
            address: form.get("address").trim()
        },

        paymentMethod: form.get("payment"),

        items: getCartProducts().map(product => ({
            productId: product.id,
            quantity: product.quantity
        }))
    };

    if (!order.customer.name ||
        !order.customer.phone ||
        !order.customer.address ||
        !order.items.length) {
        showToast("يرجى استكمال بيانات الطلب");
        return;
    }

    /*
       IMPORTANT:
       Send the order to a trusted backend.
       The server must revalidate products and prices.
       Never trust browser-supplied totals.
    */

    if (order.paymentMethod === "online") {
        showToast("الدفع الإلكتروني يحتاج ربط بوابة دفع وخادم آمن");
        return;
    }

    try {
        const response = await fetch("/api/orders", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(order)
        });

        if (!response.ok) {
            throw new Error("Order submission failed");
        }

        showToast("تم إرسال طلبك بنجاح");

        state.cart = [];
        saveCart();
        renderCart();

        elements.checkoutForm.reset();
        elements.checkout.classList.add("hidden");
        closeCart();

    } catch (error) {
        console.error(error);

        showToast("تعذر إرسال الطلب. تحقق من اتصال الخادم.");
    }
});

/* =================================
   TOAST
================================= */

let toastTimer;

function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        elements.toast.classList.remove("show");
    }, 2500);
}

/* =================================
   INIT
================================= */

loadProducts();
                       
