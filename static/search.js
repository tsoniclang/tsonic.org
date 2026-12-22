// Finds chapters by their title and text. The form is shown only when this runs.
const form = document.querySelector("form[role=search]");
const input = form.querySelector("input");
const list = form.querySelector("ul");
let pages;

async function search() {
    const query = input.value.trim().toLowerCase();
    pages ??= fetch("/search.json").then(response => response.json());
    const all = await pages;
    if (query !== input.value.trim().toLowerCase()) return;
    const ranked = all.map(page => ({ page, title: page.title.toLowerCase().indexOf(query), text: page.text.toLowerCase().split(query).length - 1 }))
        .filter(found => query.length > 1 && (found.title >= 0 || found.text > 0))
        .sort((a, b) => (b.title >= 0) - (a.title >= 0) || b.text - a.text);
    list.replaceChildren(...ranked.slice(0, 10).map(({ page }) => {
        const item = document.createElement("li"), link = document.createElement("a");
        link.href = page.url;
        link.textContent = page.title;
        item.append(link);
        return item;
    }));
    if (ranked.length === 0) list.textContent = "Nothing found";
    list.hidden = query.length < 2;
}

form.hidden = false;
input.addEventListener("input", search);
form.addEventListener("submit", event => {
    event.preventDefault();
    list.querySelector("a")?.click();
});
document.addEventListener("keydown", event => { if (event.key === "Escape") list.hidden = true; });
document.addEventListener("click", event => { if (!form.contains(event.target)) list.hidden = true; });
