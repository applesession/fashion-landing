(function () {
    const CART_STORAGE_KEY = "oblivion-cart";
    const PRODUCTS = {
        "oversized-bomber-jacket": {
            id: "oversized-bomber-jacket",
            name: "Oversized Bomber Jacket",
            price: 1450,
            image: "./assets/bomber.png",
            description: "A sharply cut bomber with oversized volume, matte hardware, and a rigid silhouette engineered to hold shape.",
            sizes: ["XS", "S", "M", "L"],
            requiresSize: true
        },
        "oversized-hoodie": {
            id: "oversized-hoodie",
            name: "Oversized Hoodie",
            price: 850,
            image: "./assets/hoodie.png",
            description: "Heavyweight cotton fleece reworked into a dramatic everyday uniform with dropped shoulders and a dense brushed finish.",
            sizes: ["XS", "S", "M", "L"],
            requiresSize: true
        },
        "flared-jeans": {
            id: "flared-jeans",
            name: "Flared Jeans",
            price: 1100,
            image: "./assets/jeans.png",
            description: "Structured denim with a long flare and strict line through the leg, balancing movement with brutalist precision.",
            sizes: ["28", "30", "32", "34"],
            requiresSize: true
        },
        "model-tshirt": {
            id: "model-tshirt",
            name: "Model T-Shirt",
            price: 450,
            image: "./assets/tshirt.png",
            description: "A refined base layer with a crisp handle, extended proportions, and a clean neckline for styling under heavier pieces.",
            sizes: ["XS", "S", "M", "L"],
            requiresSize: true
        },
        "avant-cap": {
            id: "avant-cap",
            name: "Brutalist Cap",
            price: 290,
            image: "",
            fallbackLabel: "Archive Render Pending",
            description: "A stripped-back cap with sculpted crown lines and a monochrome finish designed to sit quietly inside the full look.",
            sizes: ["One Size"],
            requiresSize: false
        },
        "structured-tote": {
            id: "structured-tote",
            name: "Structured Leather Tote",
            price: 1850,
            image: "",
            fallbackLabel: "Studio Sample",
            description: "Rigid leather construction with a clean architectural profile and enough volume for daily essentials without losing form.",
            sizes: ["One Size"],
            requiresSize: false
        }
    };

    const state = {
        cart: loadCart()
    };

    const elements = {
        triggers: Array.from(document.querySelectorAll("[data-cart-trigger]")),
        overlay: document.querySelector("[data-cart-overlay]"),
        drawer: document.querySelector("[data-cart-drawer]"),
        close: document.querySelector("[data-cart-close]"),
        items: document.querySelector("[data-cart-items]"),
        subtotal: document.querySelector("[data-cart-subtotal]"),
        clear: document.querySelector("[data-cart-clear]")
    };

    bindProductButtons();
    bindCartControls();
    renderCart();
    exposeStore();

    function loadCart() {
        try {
            const rawValue = window.localStorage.getItem(CART_STORAGE_KEY);
            if (!rawValue) {
                return [];
            }

            const parsed = JSON.parse(rawValue);

            if (Array.isArray(parsed)) {
                return parsed
                    .map(normalizeCartLine)
                    .filter(Boolean);
            }

            if (parsed && typeof parsed === "object") {
                return Object.entries(parsed).reduce(function (lines, entry) {
                    const product = PRODUCTS[entry[0]];
                    const quantity = Number(entry[1]);

                    if (!product || !Number.isFinite(quantity) || quantity <= 0 || product.requiresSize) {
                        return lines;
                    }

                    lines.push({
                        productId: product.id,
                        size: getDefaultSize(product),
                        quantity: Math.floor(quantity)
                    });

                    return lines;
                }, []);
            }

            return [];
        } catch (error) {
            return [];
        }
    }

    function normalizeCartLine(line) {
        if (!line || typeof line !== "object") {
            return null;
        }

        const product = PRODUCTS[line.productId];
        const quantity = Number(line.quantity);
        const normalizedSize = normalizeSize(product, line.size);

        if (!product || !Number.isFinite(quantity) || quantity <= 0 || !normalizedSize) {
            return null;
        }

        return {
            productId: product.id,
            size: normalizedSize,
            quantity: Math.floor(quantity)
        };
    }

    function saveCart() {
        window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(state.cart));
    }

    function bindProductButtons() {
        const buttons = document.querySelectorAll("[data-add-to-cart]");

        buttons.forEach(function (button) {
            const productId = button.getAttribute("data-product-id");
            const product = PRODUCTS[productId];

            if (!product) {
                return;
            }

            if (product.requiresSize) {
                button.textContent = "Select Size";
                button.setAttribute("aria-label", "Open size selector for " + product.name);
            }

            button.addEventListener("click", function (event) {
                event.preventDefault();
                event.stopPropagation();

                const productId = button.getAttribute("data-product-id");
                const product = PRODUCTS[productId];

                if (!product) {
                    return;
                }

                if (product.requiresSize) {
                    openQuickView(productId);
                    return;
                }

                addToCart({
                    productId: productId,
                    size: getDefaultSize(product),
                    openCartAfterAdd: true
                });
            });
        });
    }

    function bindCartControls() {
        elements.triggers.forEach(function (trigger) {
            trigger.addEventListener("click", function () {
                openCart();
            });
        });

        if (elements.close) {
            elements.close.addEventListener("click", closeCart);
        }

        if (elements.overlay) {
            elements.overlay.addEventListener("click", closeCart);
        }

        if (elements.clear) {
            elements.clear.addEventListener("click", function () {
                state.cart = [];
                saveCart();
                renderCart();
            });
        }

        if (elements.items) {
            elements.items.addEventListener("click", function (event) {
                const button = event.target.closest("[data-cart-action]");

                if (!button) {
                    return;
                }

                const action = button.getAttribute("data-cart-action");
                const productId = button.getAttribute("data-product-id");
                const size = button.getAttribute("data-size");
                const line = getCartLine(productId, size);

                if (!line) {
                    return;
                }

                if (action === "increase") {
                    addToCart({ productId: productId, size: size });
                    return;
                }

                if (action === "decrease") {
                    updateQuantity(productId, size, line.quantity - 1);
                    return;
                }

                if (action === "remove") {
                    removeFromCart(productId, size);
                }
            });
        }

        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape") {
                closeCart();
            }
        });
    }

    function addToCart(input, legacyOptions) {
        const config = normalizeAddInput(input, legacyOptions);

        if (!config) {
            return false;
        }

        const line = getCartLine(config.productId, config.size);

        if (line) {
            line.quantity += 1;
        } else {
            state.cart.push({
                productId: config.productId,
                size: config.size,
                quantity: 1
            });
        }

        saveCart();
        renderCart();

        if (config.openCartAfterAdd) {
            openCart();
        }

        return true;
    }

    function normalizeAddInput(input, legacyOptions) {
        if (typeof input === "string") {
            const product = PRODUCTS[input];
            return product ? {
                productId: input,
                size: normalizeSize(product, legacyOptions && legacyOptions.size),
                openCartAfterAdd: Boolean(legacyOptions && legacyOptions.openCartAfterAdd)
            } : null;
        }

        if (!input || typeof input !== "object") {
            return null;
        }

        const product = PRODUCTS[input.productId];

        if (!product) {
            return null;
        }

        const normalizedSize = normalizeSize(product, input.size);

        if (!normalizedSize) {
            return null;
        }

        return {
            productId: product.id,
            size: normalizedSize,
            openCartAfterAdd: Boolean(input.openCartAfterAdd)
        };
    }

    function normalizeSize(product, size) {
        if (!product) {
            return "";
        }

        if (!product.requiresSize) {
            return getDefaultSize(product);
        }

        if (typeof size !== "string") {
            return "";
        }

        return product.sizes.indexOf(size) >= 0 ? size : "";
    }

    function getDefaultSize(product) {
        return Array.isArray(product.sizes) && product.sizes.length ? product.sizes[0] : "";
    }

    function getCartLine(productId, size) {
        return state.cart.find(function (line) {
            return line.productId === productId && line.size === size;
        }) || null;
    }

    function updateQuantity(productId, size, quantity) {
        if (quantity <= 0) {
            removeFromCart(productId, size);
            return;
        }

        const line = getCartLine(productId, size);

        if (!line) {
            return;
        }

        line.quantity = quantity;
        saveCart();
        renderCart();
    }

    function removeFromCart(productId, size) {
        state.cart = state.cart.filter(function (line) {
            return !(line.productId === productId && line.size === size);
        });

        saveCart();
        renderCart();
    }

    function renderCart() {
        const entries = state.cart.filter(function (line) {
            return PRODUCTS[line.productId];
        });

        const totalItems = entries.reduce(function (sum, line) {
            return sum + line.quantity;
        }, 0);

        const subtotal = entries.reduce(function (sum, line) {
            return sum + PRODUCTS[line.productId].price * line.quantity;
        }, 0);

        elements.triggers.forEach(function (trigger) {
            const countElement = trigger.querySelector("[data-cart-count]");
            if (countElement) {
                countElement.textContent = String(totalItems);
            }

            trigger.setAttribute("aria-label", "Open cart with " + totalItems + " items");
        });

        if (elements.subtotal) {
            elements.subtotal.textContent = formatCurrency(subtotal);
        }

        if (!elements.items) {
            return;
        }

        if (!entries.length) {
            elements.items.innerHTML = [
                '<div class="cart-empty">',
                '<p class="cart-empty-title">Your cart is empty</p>',
                '<p class="cart-empty-copy">Build a monochrome uniform from the collection and it will appear here.</p>',
                "</div>"
            ].join("");
            return;
        }

        elements.items.innerHTML = entries.map(function (line) {
            const product = PRODUCTS[line.productId];
            const lineSubtotal = product.price * line.quantity;
            const escapedSize = escapeHtml(line.size);

            return [
                '<article class="cart-item">',
                renderCartMedia(product),
                '<div class="cart-item__meta">',
                '<div class="cart-item__top">',
                '<div>',
                '<div class="cart-item__name">' + escapeHtml(product.name) + "</div>",
                '<div class="cart-item__size">' + escapedSize + "</div>",
                "</div>",
                '<div class="cart-item__price">' + formatCurrency(product.price) + "</div>",
                "</div>",
                '<div class="cart-item__bottom">',
                '<div class="cart-item__controls">',
                '<button type="button" data-cart-action="decrease" data-product-id="' + escapeHtml(product.id) + '" data-size="' + escapedSize + '" aria-label="Decrease quantity">-</button>',
                '<span class="cart-item__quantity">' + line.quantity + "</span>",
                '<button type="button" data-cart-action="increase" data-product-id="' + escapeHtml(product.id) + '" data-size="' + escapedSize + '" aria-label="Increase quantity">+</button>',
                "</div>",
                '<div class="cart-item__subtotal">' + formatCurrency(lineSubtotal) + "</div>",
                "</div>",
                '<button type="button" class="cart-item__remove" data-cart-action="remove" data-product-id="' + escapeHtml(product.id) + '" data-size="' + escapedSize + '">Remove</button>',
                "</div>",
                "</article>"
            ].join("");
        }).join("");
    }

    function renderCartMedia(product) {
        if (product.image) {
            return '<img class="cart-item__image" src="' + product.image + '" alt="' + escapeHtml(product.name) + '">';
        }

        return [
            '<div class="cart-item__image cart-item__image--fallback" aria-hidden="true">',
            '<span>' + escapeHtml(product.fallbackLabel || "No Image") + "</span>",
            "</div>"
        ].join("");
    }

    function openCart() {
        if (elements.drawer) {
            elements.drawer.classList.add("is-open");
            elements.drawer.setAttribute("aria-hidden", "false");
        }

        if (elements.overlay) {
            elements.overlay.classList.add("is-open");
        }

        document.body.classList.add("cart-open");

        if (elements.close) {
            elements.close.focus();
        }
    }

    function closeCart() {
        if (elements.drawer) {
            elements.drawer.classList.remove("is-open");
            elements.drawer.setAttribute("aria-hidden", "true");
        }

        if (elements.overlay) {
            elements.overlay.classList.remove("is-open");
        }

        document.body.classList.remove("cart-open");
    }

    function openQuickView(productId) {
        if (window.OBLIVION_STORE && typeof window.OBLIVION_STORE.openQuickView === "function") {
            window.OBLIVION_STORE.openQuickView(productId);
        }
    }

    function exposeStore() {
        window.OBLIVION_STORE = Object.assign({}, window.OBLIVION_STORE, {
            addToCart: addToCart,
            closeCart: closeCart,
            formatCurrency: formatCurrency,
            getDefaultSize: getDefaultSize,
            getProduct: getProduct,
            getProducts: getProducts,
            openCart: openCart
        });
    }

    function getProduct(productId) {
        return PRODUCTS[productId] || null;
    }

    function getProducts() {
        return Object.assign({}, PRODUCTS);
    }

    function formatCurrency(value) {
        return new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: "USD",
            maximumFractionDigits: 0
        }).format(value);
    }

    function escapeHtml(value) {
        return String(value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }
}());
