import gsap from "gsap";

export const fadeInUp = (element, delay = 0) => {
    if (!element) return;

    return gsap.fromTo(
        element,
        {
            opacity: 0,
            y: 25,
        },
        {
            opacity: 1,
            y: 0,
            duration: 0.7,
            delay,
            ease: "power3.out",
        }
    );
};

export const fadeIn = (element, delay = 0) => {
    if (!element) return;

    return gsap.fromTo(
        element,
        {
            opacity: 0,
        },
        {
            opacity: 1,
            duration: 0.6,
            delay,
            ease: "power2.out",
        }
    );
};

export const staggerCards = (elements) => {
    if (!elements?.length) return;

    return gsap.fromTo(
        elements,
        {
            opacity: 0,
            y: 25,
        },
        {
            opacity: 1,
            y: 0,
            duration: 0.6,
            stagger: 0.12,
            ease: "power3.out",
        }
    );
};

export const pageTransition = (element) => {
    if (!element) return;

    return gsap.fromTo(
        element,
        {
            opacity: 0,
            y: 12,
        },
        {
            opacity: 1,
            y: 0,
            duration: 0.45,
            ease: "power2.out",
        }
    );
};