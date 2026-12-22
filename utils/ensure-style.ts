/** Adds the stylesheet to the page unless it is already there. */
export function ensureStyle(id: string, css: string): void {
    if (document.getElementById(id)) return;
    const style = document.createElement('style');
    style.id = id;
    style.textContent = css;
    document.head.append(style);
}
