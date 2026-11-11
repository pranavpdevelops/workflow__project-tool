import Lenis from "lenis";

let lenisInstance = null;
let animationFrameId = null;

export const initializeLenis = () => {
    if (lenisInstance) {
        return lenisInstance;
    }

    lenisInstance = new Lenis({
        duration: 1.2,
        smoothWheel: true,
        wheelMultiplier: 1,
        touchMultiplier: 2,
    });

    const raf = (time) => {
        if (!lenisInstance) return;

        lenisInstance.raf(time);
        animationFrameId = requestAnimationFrame(raf);
    };

    animationFrameId = requestAnimationFrame(raf);

    return lenisInstance;
};

export const destroyLenis = () => {
    if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
    }

    if (lenisInstance) {
        lenisInstance.destroy();
        lenisInstance = null;
    }
};