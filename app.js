
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const supabaseUrl = "https://qydmxucaonlmffcheebd.supabase.co";
const supabaseKey = "sb_publishable_TuQjnOziBLolijMQr6V9dg_8yWzOb9P";
const supabase = createClient(supabaseUrl, supabaseKey);

// PRODUCT DATA
let products = [];

// CUSTOMER LOGIN AND AVATAR
async function setupCustomerHeader() {
    const headerActions = document.querySelector(".header-actions");
    if (!headerActions) return;

    const loginLink = document.getElementById("loginLink");

    function showLogin() {
        const existingMenu = headerActions.querySelector(".customer-menu");
        if (existingMenu) existingMenu.remove();

        if (loginLink) {
            loginLink.textContent = "Login";
            loginLink.href = "login.html";
            loginLink.style.display = "";
        }
    }

    async function showCustomer(user) {
        if (!user) {
            showLogin();
            return;
        }

        const { data: profile, error } = await supabase
            .from("profiles")
            .select("full_name, avatar_url, is_complete")
            .eq("id", user.id)
            .maybeSingle();

        if (error) {
            console.error("Profile loading error:", error);
            showLogin();
            return;
        }

        if (!profile || !profile.is_complete) {
            window.location.href = "profile.html";
            return;
        }

        if (loginLink) loginLink.style.display = "none";

        const oldMenu = headerActions.querySelector(".customer-menu");
        if (oldMenu) oldMenu.remove();

        const wrapper = document.createElement("div");
        wrapper.className = "customer-menu";
        wrapper.style.position = "relative";

        const avatarButton = document.createElement("button");
        avatarButton.type = "button";
        avatarButton.className = "customer-avatar";
        avatarButton.setAttribute(
            "aria-label",
            "Open customer profile menu"
        );

        const showInitial = () => {
            avatarButton.replaceChildren();
            avatarButton.textContent =
                (profile.full_name || user.email || "P")
                    .trim()
                    .charAt(0)
                    .toUpperCase();
        };

        if (profile.avatar_url) {
            const image = document.createElement("img");
            image.alt = "Profile picture";
            image.style.width = "100%";
            image.style.height = "100%";
            image.style.objectFit = "cover";
            image.style.borderRadius = "50%";
            image.onerror = showInitial;
            image.src = profile.avatar_url;

            avatarButton.appendChild(image);
        } else {
            showInitial();
        }

        const dropdown = document.createElement("div");
        dropdown.className = "customer-dropdown";
        dropdown.hidden = true;

        const profileLink = document.createElement("a");
        profileLink.href = "profile.html?edit=1";
        profileLink.textContent = "My Profile";

        const helpLink = document.createElement("a");
        helpLink.href = "help.html";
        helpLink.textContent = "Help";

        const logoutButton = document.createElement("button");
        logoutButton.type = "button";
        logoutButton.textContent = "Logout";

        logoutButton.addEventListener("click", async () => {
            const { error: activityError } = await supabase
                .from("login_activity")
                .insert({
                    user_id: user.id,
                    event_type: "logout"
                });

            if (activityError) {
                console.error(
                    "Logout activity error:",
                    activityError.message
                );
            }

            const { error } = await supabase.auth.signOut();

            if (error) {
                alert("Unable to log out: " + error.message);
                return;
            }

            window.location.href = "index.html";
        });

        avatarButton.addEventListener("click", () => {
            dropdown.hidden = !dropdown.hidden;
        });

        document.addEventListener("click", event => {
            if (!wrapper.contains(event.target)) {
                dropdown.hidden = true;
            }
        });

        dropdown.append(profileLink, helpLink, logoutButton);
        wrapper.append(avatarButton, dropdown);
        headerActions.appendChild(wrapper);
    }

    // Restore the existing login session.
    const { data, error } = await supabase.auth.getSession();

    if (error) {
        console.error("Session loading error:", error);
        showLogin();
    } else if (data.session?.user) {
        await showCustomer(data.session.user);
    } else {
        showLogin();
    }

    // Update the header whenever authentication changes.
    supabase.auth.onAuthStateChange((event, session) => {
        if (event === "SIGNED_IN" && session?.user) {
            setTimeout(() => showCustomer(session.user), 0);
        } else if (event === "SIGNED_OUT") {
            showLogin();
        }
    });
}

// PRODUCT FEED
const productGrid = document.getElementById("productGrid");
const searchInput = document.getElementById("searchInput");
const categoryButtons = document.querySelectorAll(".category");
const loadingMessage = document.getElementById("loadingMessage");

let selectedCategory = "For you";
let searchText = "";
let visibleCount = 8;

// NORMALIZE CATEGORY NAMES
function normalizeCategory(category) {
    return String(category || "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");
}

// FORMAT PRICE
function formatPrice(price) {
    if (price === null || price === undefined || price === "") {
        return "Price unavailable";
    }

    const amount = Number(price);

    if (!Number.isFinite(amount)) {
        return "Price unavailable";
    }

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2
    }).format(amount);
}

// LOAD PRODUCTS FROM SUPABASE
async function loadProducts() {
    if (loadingMessage) {
        loadingMessage.textContent = "Loading products...";
    }

    const { data, error } = await supabase
        .from("products")
        .select(
            "id, name, category, description, image_url, image_urls, amazon_url, price"
        )
        .eq("is_published", true)
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Product loading error:", error.message);

        if (loadingMessage) {
            loadingMessage.textContent =
                "Unable to load products. Please try again.";
        }

        return;
    }

    products = (data || []).map(product => {
        const images = Array.isArray(product.image_urls)
            ? product.image_urls.filter(Boolean)
            : [];

        // Keep the original image as a fallback.
        if (images.length === 0 && product.image_url) {
            images.push(product.image_url);
        }

        return {
            id: product.id,
            name: product.name || "",
            category: product.category || "",
            description: product.description || "",
            image: images[0] || "",
            images: images,
            amazonUrl: product.amazon_url || "",
            price: product.price
        };
    });

    displayProducts();

    if (loadingMessage && products.length === 0) {
        loadingMessage.textContent =
            "No products available right now.";
    }
}

// FILTER PRODUCTS
function getFilteredProducts() {
    return products.filter(product => {
        const matchesCategory =
            normalizeCategory(selectedCategory) === "for you" ||
            normalizeCategory(product.category) ===
            normalizeCategory(selectedCategory);

        const matchesSearch =
            product.name.toLowerCase().includes(searchText) ||
            product.description.toLowerCase().includes(searchText);

        return matchesCategory && matchesSearch;
    });
}

// OPEN PRODUCT PAGE
function openProduct(product) {
    localStorage.setItem(
        "pickoraProducts",
        JSON.stringify(products)
    );

    const url = new URL("product.html", window.location.href);

    url.searchParams.set("id", product.id);
    url.searchParams.set("name", product.name);
    url.searchParams.set("description", product.description);
    url.searchParams.set("image", product.image);
    url.searchParams.set(
        "images",
        JSON.stringify(product.images || [])
    );
    url.searchParams.set("price", product.price ?? "");
    url.searchParams.set(
        "amazonUrl",
        product.amazonUrl || ""
    );

    window.location.href = url.toString();
}

// DISPLAY PRODUCTS
function displayProducts() {
    if (!productGrid) return;

    const filtered = getFilteredProducts();
    const visibleProducts = filtered.slice(0, visibleCount);

    productGrid.replaceChildren();

    visibleProducts.forEach(product => {
        const card = document.createElement("article");
        card.className = "product-card";

        // PRODUCT IMAGE
        const image = document.createElement("img");
        image.src = product.image;
        image.alt = product.name;
        image.className = "clickable-product-image";

        image.addEventListener("error", () => {
            image.alt = "Product image unavailable";
        });

        // PRODUCT INFORMATION
        const info = document.createElement("div");
        info.className = "product-info";

        // PRODUCT NAME
        const heading = document.createElement("h3");
        heading.textContent = product.name;

        // PRODUCT PRICE
        const price = document.createElement("p");
        price.className = "product-price";
        price.textContent = formatPrice(product.price);

        // VIEW PRODUCT BUTTON
        const viewButton = document.createElement("button");
        viewButton.className = "login-btn";
        viewButton.type = "button";
        viewButton.textContent = "View Product";

        image.addEventListener("click", () => openProduct(product));
        heading.addEventListener("click", () => openProduct(product));
        viewButton.addEventListener("click", () => openProduct(product));

        // Description intentionally hidden from homepage cards.
        info.append(heading, price, viewButton);
        card.append(image, info);

        productGrid.appendChild(card);
    });

    if (loadingMessage) {
        loadingMessage.textContent =
            visibleProducts.length < filtered.length
                ? "Scroll down to discover more..."
                : "You've seen all products.";
    }
}

// SEARCH
if (searchInput) {
    searchInput.addEventListener("input", event => {
        searchText = event.target.value.toLowerCase().trim();
        visibleCount = 8;
        displayProducts();
    });
}

// CATEGORIES
categoryButtons.forEach(button => {
    button.addEventListener("click", () => {
        categoryButtons.forEach(item =>
            item.classList.remove("active")
        );

        button.classList.add("active");

        selectedCategory =
            button.dataset.category || button.textContent.trim();

        visibleCount = 8;
        displayProducts();
    });
});

// INFINITE SCROLL
const sentinel = document.getElementById("scrollSentinel");

if (sentinel) {
    const observer = new IntersectionObserver(entries => {
        if (entries[0].isIntersecting) {
            const filtered = getFilteredProducts();

            if (visibleCount < filtered.length) {
                visibleCount += 4;
                displayProducts();
            }
        }
    });

    observer.observe(sentinel);
}

// START
loadProducts();
setupCustomerHeader();
