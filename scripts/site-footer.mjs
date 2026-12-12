// Single source for the shared site footer.
//
// Pages carry a placeholder comment instead of inline footer markup:
//   <!-- site-footer -->
//   <!-- site-footer variant="blog" -->
// scripts/build.mjs (dist) and scripts/dev.mjs (local runtime) replace the
// placeholder with siteFooter(variant). Never copy footer markup into a
// page directly; add a variant here when a page needs a slot difference
// (contact CTA, blog photo credits, legal page without business-info data).
export const siteFooterPattern = /<!--\s*site-footer(?:\s+variant="(\w+)")?\s*-->/gu;

/** @param {string} html */
export function expandSiteFooter(html) {
  return html.replace(new RegExp(siteFooterPattern.source, 'gu'), (_match, variant) =>
    siteFooter(variant ?? 'default'),
  );
}

const variants = {
  default: {},
  contact: { ctaHref: '/#work', ctaText: 'See selected work' },
  blog: { credits: 'Photos by Ron Lach, Stefan Coders, and Luis Gomes via Pexels.' },
  legal: { business: false, ctaText: 'Contact Liana Labs', extraNav: true },
};

/** @param {string} [variant] */
export function siteFooter(variant = 'default') {
  const preset = variants[/** @type {keyof typeof variants} */ (variant)] ?? variants.default;
  const business = preset.business !== false;
  const biz = (/** @type {string} */ name) => (business ? ` data-business="${name}"` : '');
  const ctaHref = preset.ctaHref ?? '/contact/';
  const ctaText = preset.ctaText ?? 'Start a conversation';
  const copyright = business
    ? `<span>© 2026 <span${biz('legalName')}>Liana Labs</span></span>`
    : '<span>© 2026 Liana Labs</span>';
  return `<footer class="footer closing site-footer" aria-labelledby="site-footer-title">
      <div class="wrap site-footer-inner">
        <div class="site-footer-main">
          <div class="site-footer-call">
            <p class="site-footer-kicker"${biz('legalName')}>Liana Labs</p>
            <h2 id="site-footer-title">Make the next step useful.</h2>
            <a class="site-footer-action" href="${ctaHref}"
              >${ctaText} <span aria-hidden="true">↗</span></a
            >
          </div>
          <div class="site-footer-support">
            <div class="site-footer-info">
              <p class="site-footer-group-label">Business information</p>
              <dl class="site-footer-details">
                <div>
                  <dt>Business name</dt>
                  <dd${biz('legalName')}>Liana Labs</dd>
                </div>
                <div>
                  <dt>Representative</dt>
                  <dd${biz('representative')}>Sungwon Choi</dd>
                </div>
                <div>
                  <dt>Location</dt>
                  <dd${biz('address')}>Teheran-ro 70-gil, Gangnam-gu, Seoul</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>
                    <a href="/contact/"${biz('email')}>boyd@lianalabs.org</a>
                  </dd>
                </div>
              </dl>
            </div>
            <div class="site-footer-nav">
              <p class="site-footer-group-label">Explore</p>
              <nav class="site-footer-links" aria-label="Explore Liana Labs">
                <a href="/">Studio</a>
                <a href="/tools/">Tools</a>
                <a href="/blog/">Blog</a>
                <a href="/contact/">Contact</a>${preset.extraNav ? '\n                <a href="/legal/">Terms &amp; Privacy</a>' : ''}
              </nav>
            </div>
          </div>
        </div>
        <div class="site-footer-bottom">
          ${copyright}${preset.credits ? `\n          <span>${preset.credits}</span>` : ''}
          <a href="#top">Back to top</a>
        </div>
      </div>
    </footer>`;
}
