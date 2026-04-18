(function () {
    const IMAGE_SELECTOR = '.set-card img, .tracker-card img, .compare-table th img';

    function createLightbox() {
        const overlay = document.createElement('div');
        overlay.className = 'image-lightbox';
        overlay.hidden = true;
        overlay.innerHTML = '<div class="image-lightbox-content" role="dialog" aria-modal="true" aria-label="Enlarged product image"><button type="button" class="image-lightbox-close" aria-label="Close enlarged image">Close</button><img class="image-lightbox-img" alt=""></div>';
        document.body.appendChild(overlay);
        return overlay;
    }

    function initializeImageLightbox() {
        if (!document.querySelector(IMAGE_SELECTOR)) return;

        const overlay = createLightbox();
        const overlayImage = overlay.querySelector('.image-lightbox-img');

        function openLightbox(sourceImage) {
            overlayImage.src = sourceImage.currentSrc || sourceImage.src;
            overlayImage.alt = sourceImage.alt || 'Enlarged product image';
            overlay.hidden = false;
            document.body.classList.add('lightbox-open');
        }

        function closeLightbox() {
            overlay.hidden = true;
            overlayImage.src = '';
            document.body.classList.remove('lightbox-open');
        }

        document.addEventListener('click', (event) => {
            const image = event.target.closest(IMAGE_SELECTOR);
            if (image) {
                openLightbox(image);
                return;
            }

            if (event.target === overlay || event.target.closest('.image-lightbox-close')) {
                closeLightbox();
            }
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && !overlay.hidden) {
                closeLightbox();
            }
        });
    }

    document.addEventListener('DOMContentLoaded', initializeImageLightbox);
})();
