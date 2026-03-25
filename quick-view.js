(function () {
    const store = window.OBLIVION_STORE;

    if (!store) {
        return;
    }

    const cardSelector = "[data-product-card]";
    const state = {
        currentProductId: null,
        selectedSize: ""
    };

    const elements = createModal();

    bindCardTriggers();
    bindModalControls();
    exposeQuickView();

    function bindCardTriggers() {
        const cards = document.querySelectorAll(cardSelector);

        cards.forEach(function (card) {
            card.addEventListener("click", function (event) {
                const quickViewButton = event.target.closest("[data-quick-view-trigger]");
                const actionButton = event.target.closest("button, a");

                if (quickViewButton) {
                    event.preventDefault();
                    openModal(card.getAttribute("data-product-id"));
                    return;
                }

                if (actionButton) {
                    return;
                }

                openModal(card.getAttribute("data-product-id"));
            });
        });
    }

    function bindModalControls() {
        elements.close.addEventListener("click", closeModal);
        elements.overlay.addEventListener("click", closeModal);

        elements.modal.addEventListener("click", function (event) {
            const sizeButton = event.target.closest("[data-size-option]");

            if (sizeButton) {
                setSelectedSize(sizeButton.getAttribute("data-size-option"));
            }
        });

        elements.addButton.addEventListener("click", function () {
            if (!state.currentProductId) {
                return;
            }

            const productId = state.currentProductId;
            const selectedSize = state.selectedSize;
            const product = store.getProduct(state.currentProductId);

            if (!product) {
                return;
            }

            if (product.requiresSize && !state.selectedSize) {
                updateAddButtonState(product);
                return;
            }

            closeModal();
            store.addToCart({
                productId: productId,
                size: selectedSize,
                openCartAfterAdd: true
            });
        });

        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape") {
                closeModal();
            }
        });
    }

    function openModal(productId) {
        const product = store.getProduct(productId);

        if (!product) {
            return;
        }

        state.currentProductId = productId;
        state.selectedSize = product.requiresSize ? "" : store.getDefaultSize(product);

        renderModal(product);

        elements.overlay.classList.add("is-open");
        elements.overlay.setAttribute("aria-hidden", "false");
        elements.modal.classList.add("is-open");
        elements.modal.setAttribute("aria-hidden", "false");
        document.body.classList.add("quick-view-open");
        elements.close.focus();
    }

    function closeModal() {
        if (!state.currentProductId) {
            return;
        }

        state.currentProductId = null;
        state.selectedSize = "";
        elements.overlay.classList.remove("is-open");
        elements.overlay.setAttribute("aria-hidden", "true");
        elements.modal.classList.remove("is-open");
        elements.modal.setAttribute("aria-hidden", "true");
        document.body.classList.remove("quick-view-open");
    }

    function renderModal(product) {
        elements.kicker.textContent = "Quick View";
        elements.title.textContent = product.name;
        elements.price.textContent = store.formatCurrency(product.price);
        elements.description.textContent = product.description || "Monochrome wardrobe staple from the OBLIVION season edit.";

        renderMedia(product);
        renderSizes(product);
        updateAddButtonState(product);
    }

    function renderMedia(product) {
        if (product.image) {
            elements.media.innerHTML = '<img src="' + escapeHtml(product.image) + '" alt="' + escapeHtml(product.name) + '">';
            return;
        }

        elements.media.innerHTML = [
            '<div class="quick-view-media__fallback">',
            '<span>' + escapeHtml(product.fallbackLabel || "No Image Available") + "</span>",
            "</div>"
        ].join("");
    }

    function renderSizes(product) {
        const sizes = Array.isArray(product.sizes) ? product.sizes : [];

        if (!sizes.length) {
            elements.sizes.innerHTML = "";
            elements.sizesSection.hidden = true;
            return;
        }

        elements.sizesSection.hidden = false;
        elements.sizes.innerHTML = sizes.map(function (size) {
            const isSelected = size === state.selectedSize;

            return [
                '<button type="button" class="quick-view-size' + (isSelected ? " is-selected" : "") + '" data-size-option="' + escapeHtml(size) + '" aria-pressed="' + (isSelected ? "true" : "false") + '">',
                escapeHtml(size),
                "</button>"
            ].join("");
        }).join("");
    }

    function setSelectedSize(size) {
        const product = state.currentProductId ? store.getProduct(state.currentProductId) : null;

        if (!product || product.sizes.indexOf(size) < 0) {
            return;
        }

        state.selectedSize = size;

        const buttons = elements.sizes.querySelectorAll("[data-size-option]");
        buttons.forEach(function (button) {
            const isSelected = button.getAttribute("data-size-option") === size;
            button.classList.toggle("is-selected", isSelected);
            button.setAttribute("aria-pressed", isSelected ? "true" : "false");
        });

        updateAddButtonState(product);
    }

    function updateAddButtonState(product) {
        const canAdd = !product.requiresSize || Boolean(state.selectedSize);

        elements.addButton.disabled = !canAdd;
        elements.addButton.textContent = canAdd ? "Add to Cart" : "Select Size";

        if (!product.requiresSize) {
            elements.note.textContent = "Selected size: " + store.getDefaultSize(product);
            return;
        }

        elements.note.textContent = state.selectedSize
            ? "Selected size: " + state.selectedSize
            : "Select a size to add this piece to cart.";
    }

    function exposeQuickView() {
        window.OBLIVION_STORE = Object.assign({}, window.OBLIVION_STORE, {
            closeQuickView: closeModal,
            openQuickView: openModal
        });
    }

    function createModal() {
        const overlay = document.createElement("div");
        const modal = document.createElement("aside");

        overlay.className = "quick-view-overlay";
        overlay.setAttribute("aria-hidden", "true");

        modal.className = "quick-view-modal";
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.setAttribute("aria-hidden", "true");
        modal.setAttribute("aria-labelledby", "quick-view-title");

        modal.innerHTML = [
            '<div class="quick-view-media" data-quick-view-media></div>',
            '<div class="quick-view-content">',
            '<button type="button" class="quick-view-close" data-quick-view-close aria-label="Close quick view">X</button>',
            '<div class="quick-view-body">',
            '<p class="quick-view-kicker" data-quick-view-kicker></p>',
            '<h2 class="quick-view-title" id="quick-view-title" data-quick-view-title></h2>',
            '<p class="quick-view-price" data-quick-view-price></p>',
            '<p class="quick-view-description" data-quick-view-description></p>',
            '<div class="quick-view-size-section" data-quick-view-size-section>',
            '<p class="quick-view-label">Sizes</p>',
            '<div class="quick-view-sizes" data-quick-view-sizes></div>',
            "</div>",
            "</div>",
            '<div class="quick-view-footer">',
            '<button type="button" class="quick-view-cta" data-quick-view-add>Add to Cart</button>',
            '<p class="quick-view-note" data-quick-view-note></p>',
            "</div>",
            "</div>"
        ].join("");

        document.body.appendChild(overlay);
        document.body.appendChild(modal);

        return {
            addButton: modal.querySelector("[data-quick-view-add]"),
            close: modal.querySelector("[data-quick-view-close]"),
            description: modal.querySelector("[data-quick-view-description]"),
            kicker: modal.querySelector("[data-quick-view-kicker]"),
            media: modal.querySelector("[data-quick-view-media]"),
            modal: modal,
            note: modal.querySelector("[data-quick-view-note]"),
            overlay: overlay,
            price: modal.querySelector("[data-quick-view-price]"),
            sizes: modal.querySelector("[data-quick-view-sizes]"),
            sizesSection: modal.querySelector("[data-quick-view-size-section]"),
            title: modal.querySelector("[data-quick-view-title]")
        };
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
