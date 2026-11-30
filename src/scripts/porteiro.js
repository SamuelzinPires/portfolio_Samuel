// Porteiro da abertura: decide, antes de a página aparecer, se a abertura toca (marca <html data-abertura>).
// Vai embutido no <head> (Base.astro) e a regra de segurança (vercel.json) libera só este texto, pela impressão
// digital dele (hash). Mudou qualquer caractere aqui? `npm test` mostra o hash novo para pôr no vercel.json.
(function () {
  var chave = 'portfolio:abertura';
  try {
    var jaEntrou = sessionStorage.getItem(chave);
    sessionStorage.setItem(chave, '1'); // qualquer página conta como "a visita já começou"
    if (jaEntrou) return;
    if (location.pathname !== '/' || location.hash || document.visibilityState === 'hidden') return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (navigator.connection && navigator.connection.saveData) return;
    document.documentElement.setAttribute('data-abertura', '');
  } catch (erro) {
    // sem sessionStorage (ou outra surpresa): a página abre direto
  }
})();
