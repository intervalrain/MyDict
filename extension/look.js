// Runs before the page is drawn, so that it never flashes in the wrong colors.
// The database cannot be read in time, so lib/look.js keeps a copy here.
{
  const { style = 'simple', scheme = '' } = JSON.parse(localStorage.getItem('look') ?? '{}');
  document.documentElement.dataset.scheme = scheme;
  document.getElementById('style').href = `styles/${style}/style.css`;
}
