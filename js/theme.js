/* Applies the saved theme before the page paints, so there is no flash of the wrong colours. */
(function () { try { var t = localStorage.getItem('em-theme'); if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t); } catch (e) {} })();
