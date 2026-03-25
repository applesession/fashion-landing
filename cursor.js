(function () {
    const supportsFinePointer = window.matchMedia("(pointer: fine)").matches;
    const supportsHover = window.matchMedia("(hover: hover)").matches;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!supportsFinePointer || !supportsHover || prefersReducedMotion) {
        return;
    }

    const cursorRoot = document.createElement("div");
    const cursorRing = document.createElement("div");
    const cursorDot = document.createElement("div");
    const interactiveSelector = [
        "a",
        "button",
        ".item",
        ".item-img-wrapper",
        ".cart-item",
        ".cart-item__controls",
        ".cart-item__remove"
    ].join(", ");

    let animationFrameId = null;
    let isVisible = false;
    let isHovering = false;
    let isPressed = false;
    let activeButton = null;
    let hasPosition = false;
    let pointerX = 0;
    let pointerY = 0;
    let ringX = 0;
    let ringY = 0;

    cursorRoot.className = "cursor-root";
    cursorRing.className = "cursor-ring";
    cursorDot.className = "cursor-dot";
    cursorRoot.setAttribute("aria-hidden", "true");

    cursorRoot.appendChild(cursorRing);
    cursorRoot.appendChild(cursorDot);
    document.body.appendChild(cursorRoot);
    document.body.classList.add("custom-cursor-enabled");

    document.addEventListener("mousemove", handlePointerMove, { passive: true });
    document.addEventListener("mouseover", handlePointerEnterInteractive, { passive: true });
    document.addEventListener("mouseout", handlePointerLeaveInteractive, { passive: true });
    document.addEventListener("mousedown", handlePointerDown, { passive: true });
    document.addEventListener("mouseup", handlePointerUp, { passive: true });
    window.addEventListener("mouseout", handleWindowMouseOut, { passive: true });
    window.addEventListener("blur", hideCursor, { passive: true });
    document.addEventListener("visibilitychange", handleVisibilityChange, { passive: true });

    animate();

    function handlePointerMove(event) {
        pointerX = event.clientX;
        pointerY = event.clientY;

        if (!hasPosition) {
            ringX = pointerX;
            ringY = pointerY;
            hasPosition = true;
        }

        updateCursorPosition(cursorDot, pointerX, pointerY);
        showCursor();
    }

    function handlePointerEnterInteractive(event) {
        const target = getClosestInteractive(event.target);
        setHovering(Boolean(target));
        updateButtonHover(event.target);
    }

    function handlePointerLeaveInteractive(event) {
        const nextTarget = getClosestInteractive(event.relatedTarget);
        setHovering(Boolean(nextTarget));
        updateButtonHover(event.relatedTarget);
    }

    function handlePointerDown() {
        isPressed = true;
        cursorRoot.classList.add("is-pressed");
    }

    function handlePointerUp() {
        isPressed = false;
        cursorRoot.classList.remove("is-pressed");
    }

    function handleVisibilityChange() {
        if (document.hidden) {
            hideCursor();
        }
    }

    function handleWindowMouseOut(event) {
        if (!event.relatedTarget && !event.toElement) {
            hideCursor();
        }
    }

    function showCursor() {
        if (!isVisible) {
            isVisible = true;
            cursorRoot.classList.add("is-visible");
        }
    }

    function hideCursor() {
        isVisible = false;
        isPressed = false;
        setHovering(false);
        setButtonHover(null);
        cursorRoot.classList.remove("is-visible", "is-pressed");
    }

    function animate() {
        const smoothing = isHovering ? 0.24 : 0.18;

        ringX += (pointerX - ringX) * smoothing;
        ringY += (pointerY - ringY) * smoothing;

        updateCursorPosition(cursorRing, ringX, ringY);

        animationFrameId = window.requestAnimationFrame(animate);
    }

    function updateCursorPosition(element, x, y) {
        element.style.setProperty("--cursor-x", x + "px");
        element.style.setProperty("--cursor-y", y + "px");
    }

    function setHovering(nextValue) {
        if (isHovering === nextValue) {
            return;
        }

        isHovering = nextValue;
        cursorRoot.classList.toggle("is-hovering", isHovering);
    }

    function updateButtonHover(target) {
        if (!(target instanceof Element)) {
            setButtonHover(null);
            return;
        }

        setButtonHover(target.closest("button"));
    }

    function setButtonHover(buttonElement) {
        if (activeButton === buttonElement) {
            return;
        }

        activeButton = buttonElement;
        cursorRoot.classList.remove("is-button-hover");

        if (!buttonElement) {
            return;
        }

        // Restart the bloom animation when entering a new button target.
        void cursorRoot.offsetWidth;
        cursorRoot.classList.add("is-button-hover");
    }

    function getClosestInteractive(target) {
        if (!(target instanceof Element)) {
            return null;
        }

        return target.closest(interactiveSelector);
    }

    window.addEventListener("pagehide", function () {
        if (animationFrameId !== null) {
            window.cancelAnimationFrame(animationFrameId);
        }
    }, { passive: true });
}());
