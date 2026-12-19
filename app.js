

const products = [
    { name: "Wireless Headphones", category: "Electronics", description: "Comfortable headphones for everyday use.", image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500" },
    { name: "Stylish Handbag", category: "Fashion", description: "A simple and elegant everyday bag.", image: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=500" },
    { name: "Skincare Essentials", category: "Beauty", description: "A collection of everyday skincare products.", image: "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=500" },
    { name: "Home Decor", category: "Everyday finds", description: "A natural touch for your home.", image: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=500" },
    { name: "Smartphone", category: "Mobiles", description: "Explore mobile devices.", image: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=500" },
    { name: "Children's Toy", category: "Toys", description: "A fun toy for little ones.", image: "https://images.unsplash.com/photo-1599623560574-39d485900c95?w=500" },
    { name: "Coffee Maker", category: "Appliances", description: "Make your morning coffee at home.", image: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=500" },
    { name: "Reading Book", category: "Books", description: "Discover your next favourite read.", image: "https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=500" }
];

const productGrid = document.getElementById("productGrid");
const searchInput = document.getElementById("searchInput");
const categoryButtons = document.querySelectorAll(".category");
const loadingMessage = document.getElementById("loadingMessage");

let selectedCategory = "For you";
let searchText = "";
let visibleCount = 8;

function getFilteredProducts() {
    return products.filter(product => {
        const matchesCategory =
            selectedCategory === "For you" ||
            product.category === selectedCategory;

        const matchesSearch =
            product.name.toLowerCase().includes(searchText) ||
            product.description.toLowerCase().includes(searchText);

        return matchesCategory && matchesSearch;
    });
}

function openProduct(product) {
    localStorage.setItem("pickoraProducts", JSON.stringify(products));
    const url = new URL("product.html", window.location.href);
    url.searchParams.set("name", product.name);
    url.searchParams.set("description", product.description);
    url.searchParams.set("image", product.image);
    window.location.href = url.toString();
}

function displayProducts() {
    const filtered = getFilteredProducts();
    const visibleProducts = filtered.slice(0, visibleCount);

    productGrid.innerHTML = "";

    visibleProducts.forEach(product => {
        const card = document.createElement("article");
        card.className = "product-card";

        card.innerHTML = `
            <img src="${product.image}"
                 alt="${product.name}"
                 class="clickable-product-image">

            <div class="product-info">
                <h3>${product.name}</h3>
                <p>${product.description}</p>
                <button class="login-btn" type="button">
                    View Product
                </button>
            </div>
        `;

        card.querySelector("img").addEventListener("click", () => {
            openProduct(product);
        });

        card.querySelector("button").addEventListener("click", () => {
            openProduct(product);
        });

        productGrid.appendChild(card);
    });

    loadingMessage.textContent =
        visibleProducts.length < filtered.length
            ? "Scroll down to discover more..."
            : "You've seen all demo products.";
}

searchInput.addEventListener("input", event => {
    searchText = event.target.value.toLowerCase().trim();
    visibleCount = 8;
    displayProducts();
});

categoryButtons.forEach(button => {
    button.addEventListener("click", () => {
        categoryButtons.forEach(item => item.classList.remove("active"));
        button.classList.add("active");

        selectedCategory = button.dataset.category;
        visibleCount = 8;
        displayProducts();
    });
});

const observer = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting) {
        const filtered = getFilteredProducts();

        if (visibleCount < filtered.length) {
            visibleCount += 4;
            displayProducts();
        }
    }
});

observer.observe(document.getElementById("scrollSentinel"));

displayProducts();
