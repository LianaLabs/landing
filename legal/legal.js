const languageSelect = /** @type {HTMLSelectElement} */ (document.getElementById('legal-language'));
const intro = /** @type {HTMLElement} */ (document.getElementById('legal-intro'));
const documents = /** @type {HTMLElement} */ (document.querySelector('.legal-documents'));
const errorMessage = /** @type {HTMLElement} */ (document.getElementById('legal-load-error'));
const languageLabels = {
  en: 'English',
  ko: '한국어',
  zh: '简体中文',
};

function renderSections(target, sections) {
  target.replaceChildren(
    ...sections.map(section => {
      const wrapper = document.createElement('section');
      wrapper.className = 'legal-section';
      const heading = document.createElement('h3');
      heading.textContent = section.heading;
      wrapper.append(heading);
      for (const text of section.paragraphs) {
        const paragraph = document.createElement('p');
        paragraph.textContent = text;
        wrapper.append(paragraph);
      }
      return wrapper;
    }),
  );
}

async function loadPolicy(language) {
  documents.setAttribute('aria-busy', 'true');
  errorMessage.hidden = true;
  try {
    const response = await fetch(`/legal/policies/${language}.json`, { cache: 'no-cache' });
    if (!response.ok) throw new Error('policy_unavailable');
    const policy = await response.json();

    document.documentElement.lang = policy.htmlLang;
    document.title = policy.pageTitle;
    document.getElementById('legal-kicker').textContent = policy.kicker;
    document.getElementById('legal-page-title').textContent = policy.pageTitle;
    intro.textContent = policy.intro;
    document.getElementById('legal-language-label').textContent = policy.languageLabel;
    document.getElementById('legal-updated').textContent =
      `${policy.updatedLabel}: ${policy.updatedAt}`;
    document.getElementById('terms-title').textContent = policy.terms.title;
    document.getElementById('terms-intro').textContent = policy.terms.intro;
    document.getElementById('privacy-title').textContent = policy.privacy.title;
    document.getElementById('privacy-intro').textContent = policy.privacy.intro;
    renderSections(document.getElementById('terms-sections'), policy.terms.sections);
    renderSections(document.getElementById('privacy-sections'), policy.privacy.sections);

    const controller = document.getElementById('legal-controller');
    controller.replaceChildren();
    const controllerTitle = document.createElement('strong');
    controllerTitle.textContent = policy.controller.title;
    const controllerName = document.createElement('span');
    controllerName.textContent = `${policy.controller.nameLabel}: ${policy.controller.name}`;
    const representative = document.createElement('span');
    representative.textContent = `${policy.controller.representativeLabel}: ${policy.controller.representative}`;
    const address = document.createElement('span');
    address.textContent = `${policy.controller.addressLabel}: ${policy.controller.address}`;
    const emailRow = document.createElement('span');
    emailRow.append(`${policy.controller.emailLabel}: `);
    const emailLink = document.createElement('a');
    emailLink.href = 'mailto:boyd@lianalabs.org';
    emailLink.textContent = 'boyd@lianalabs.org';
    emailRow.append(emailLink);
    controller.append(controllerTitle, controllerName, representative, address, emailRow);
    languageSelect.value = language;
  } catch {
    errorMessage.hidden = false;
  } finally {
    documents.setAttribute('aria-busy', 'false');
  }
}

const requestedLanguage = new URL(window.location.href).searchParams.get('lang');
const browserLanguage = navigator.language.toLowerCase();
const preferredLanguage = browserLanguage.startsWith('ko')
  ? 'ko'
  : browserLanguage.startsWith('zh')
    ? 'zh'
    : 'en';
const initialLanguage = Object.hasOwn(languageLabels, requestedLanguage)
  ? requestedLanguage
  : preferredLanguage;
languageSelect.value = initialLanguage;
void loadPolicy(initialLanguage);

languageSelect.addEventListener('change', () => {
  const language = Object.hasOwn(languageLabels, languageSelect.value)
    ? languageSelect.value
    : 'en';
  const url = new URL(window.location.href);
  url.searchParams.set('lang', language);
  window.history.replaceState(null, '', url);
  void loadPolicy(language);
});
