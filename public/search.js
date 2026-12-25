// Choose the theme before the first paint. The rest of the page needs no script to read.
const root = document.documentElement;
try { root.dataset.theme = localStorage.getItem("tsonic-theme") || ""; } catch {}
if (!root.dataset.theme) root.dataset.theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";

document.addEventListener("DOMContentLoaded", () => {
    const byId = id => document.getElementById(id);
    const theme = byId("theme");
    theme.setAttribute("aria-pressed", root.dataset.theme === "dark");
    theme.onclick = () => {
        root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
        theme.setAttribute("aria-pressed", root.dataset.theme === "dark");
        try { localStorage.setItem("tsonic-theme", root.dataset.theme); } catch {}
    };

    const chapters = byId("chapters"), menu = byId("menu"), shade = byId("shade");
    const active = chapters.querySelector("[aria-current]");
    function showCurrent() {
        if (active && chapters.clientHeight && active.offsetTop > chapters.clientHeight - 75) {
            chapters.scrollTop = active.offsetTop - chapters.clientHeight / 2;
        }
    }
    showCurrent();
    function navigate(open) {
        chapters.classList.toggle("open", open);
        shade.hidden = !open;
        menu.setAttribute("aria-expanded", open);
        menu.setAttribute("aria-label", open ? "Hide chapters" : "Show chapters");
        byId("article").inert = open;
        if (open) {
            showCurrent();
            (active || chapters.querySelector("a"))?.focus();
        } else menu.focus();
    }
    menu.onclick = () => navigate(shade.hidden);
    shade.onclick = () => navigate(false);
    matchMedia("(max-width: 52rem)").onchange = () => { if (!shade.hidden) navigate(false); showCurrent(); };

    const outline = [...document.querySelectorAll("#TableOfContents a")].map(link => ({
        link, heading: byId(decodeURIComponent(link.hash.slice(1)))
    })).filter(item => item.heading);
    let current;
    function follow() {
        const next = (outline.findLast(item => item.heading.getBoundingClientRect().top < document.querySelector("header").offsetHeight + 80) || outline[0])?.link;
        if (next === current) return;
        current?.removeAttribute("aria-current");
        next?.setAttribute("aria-current", "location");
        current = next;
    }
    addEventListener("scroll", follow, { passive: true });
    follow();

    for (const example of document.querySelectorAll("figure.example")) {
        const source = example.querySelector("code");
        const copy = example.querySelector("[data-copy]");
        copy.onclick = async () => {
            const label = copy.querySelector("span");
            try {
                await navigator.clipboard.writeText(source.textContent);
                label.textContent = "Copied";
            } catch {
                getSelection().selectAllChildren(source);
                label.textContent = "Selected";
            }
            setTimeout(() => { label.textContent = "Copy"; }, 1600);
        };
        const save = example.querySelector("[data-download]");
        if (save) save.onclick = () => {
            const link = document.createElement("a");
            link.download = example.dataset.file.split("/").at(-1);
            const blob = new Blob([source.textContent], { type: "text/plain;charset=utf-8" });
            link.href = URL.createObjectURL(blob);
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 2000);
        };
    }

    const finder = byId("finder"), input = finder.querySelector("input"), matches = byId("matches");
    let index, chosen;
    function select(link) {
        chosen?.classList.remove("chosen");
        chosen = link;
        chosen?.classList.add("chosen");
        chosen?.scrollIntoView({ block: "nearest" });
    }
    function say(message) {
        const paragraph = document.createElement("p");
        paragraph.textContent = message;
        matches.replaceChildren(paragraph);
    }
    async function search() {
        const query = input.value.trim().toLowerCase();
        select(null);
        if (!query) { matches.replaceChildren(); return; }
        index ??= fetch("/search.json").then(result => result.json());
        let pages;
        try { pages = await index; }
        catch { index = null; say("Could not load the search index. Try again."); return; }
        if (input.value.trim().toLowerCase() !== query) return;
        const words = query.split(/\s+/), ranked = [];
        for (const page of pages) {
            const title = page.title.toLowerCase(), text = page.text.toLowerCase();
            if (!words.every(word => title.includes(word) || text.includes(word))) continue;
            const score = (title === query ? 1000 : title.includes(query) ? 500 : 0)
                + words.filter(word => title.includes(word)).length * 100
                + Math.min(90, text.split(query).length);
            ranked.push({ page, score });
        }
        ranked.sort((a, b) => b.score - a.score);
        if (!ranked.length) return say("No matching chapters.");
        matches.replaceChildren(...ranked.slice(0, 12).map(({ page }) => {
            const link = document.createElement("a"), label = document.createElement("small");
            link.href = page.url;
            label.textContent = page.url;
            link.append(page.title, label);
            return link;
        }));
        select(matches.firstElementChild);
    }
    byId("search").onclick = () => {
        if (!shade.hidden) navigate(false);
        finder.showModal();
        input.select();
    };
    finder.addEventListener("click", event => { if (event.target === finder) finder.close(); });
    input.addEventListener("input", search);
    input.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            chosen?.click();
        } else if (chosen && ["ArrowDown", "ArrowUp"].includes(event.key)) {
            event.preventDefault();
            select(event.key === "ArrowDown" ? chosen.nextElementSibling || matches.firstElementChild
                : chosen.previousElementSibling || matches.lastElementChild);
        }
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !shade.hidden) navigate(false);
        if (event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            byId("search").click();
        }
    });
});
