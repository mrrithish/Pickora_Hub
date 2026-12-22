
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// ==========================================
// 1. SUPABASE CONNECTION
// ==========================================

const supabaseUrl = "https://qydmxucaonlmffcheebd.supabase.co";
const supabaseKey = "sb_publishable_TuQjnOziBLolijMQr6V9dg_8yWzOb9P";

const supabase = createClient(supabaseUrl, supabaseKey);

const ADMIN_UID = "12daa9cc-e443-489d-9a90-8f7fd8290f60";

const loginSection = document.getElementById("adminLogin");
const dashboard = document.getElementById("adminDashboard");
const loginForm = document.getElementById("adminLoginForm");
const loginError = document.getElementById("loginError");
const logoutBtn = document.getElementById("logoutBtn");

let customers = [];

// ==========================================
// 2. MULTIPLE PRODUCT IMAGE MANAGEMENT
// ==========================================

const productImageInput = document.getElementById("productImage");
const productImageFile = document.getElementById("productImageFile");
const productImagePreview = document.getElementById("productImagePreview");
const imagePreviewContainer = document.getElementById("imagePreviewContainer");

let imageEntries = [];
let previewObjectUrls = [];

productImageFile.multiple = true;
productImageFile.accept = "image/*";

function clearPreviewObjectUrls() {
    previewObjectUrls.forEach(url => URL.revokeObjectURL(url));
    previewObjectUrls = [];
}

function renderProductImages() {
    clearPreviewObjectUrls();

    productImagePreview.hidden = true;

    let gallery = imagePreviewContainer.querySelector(".multi-image-gallery");

    if (!gallery) {
        gallery = document.createElement("div");
        gallery.className = "multi-image-gallery";
        imagePreviewContainer.appendChild(gallery);
    }

    gallery.replaceChildren();

    const entriesToShow = [...imageEntries];
    const pastedUrl = productImageInput.value.trim();

    if (pastedUrl && !entriesToShow.some(entry =>
        entry.type === "url" && entry.value === pastedUrl
    )) {
        entriesToShow.push({
            type: "url",
            value: pastedUrl,
            isDraft: true
        });
    }

    const placeholder =
        imagePreviewContainer.querySelector(".image-placeholder");

    if (placeholder) {
        placeholder.style.display = entriesToShow.length ? "none" : "";
    }

    entriesToShow.forEach((entry, index) => {
        const item = document.createElement("div");
        item.className = "multi-image-item";

        const image = document.createElement("img");
        image.alt = `Product image ${index + 1}`;
        image.loading = "lazy";

        if (entry.type === "file") {
            const objectUrl = URL.createObjectURL(entry.file);
            previewObjectUrls.push(objectUrl);
            image.src = objectUrl;
        } else {
            image.src = entry.value;
        }

        image.onerror = () => {
            image.alt = "Image could not be loaded";
            image.classList.add("image-load-error");
        };

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "remove-product-image";
        removeButton.textContent = "×";
        removeButton.title = "Remove image";

        removeButton.addEventListener("click", () => {
            if (entry.isDraft) {
                productImageInput.value = "";
            } else {
                const indexToRemove = imageEntries.indexOf(entry);

                if (indexToRemove !== -1) {
                    imageEntries.splice(indexToRemove, 1);
                }
            }

            renderProductImages();
        });

        item.append(image, removeButton);
        gallery.appendChild(item);
    });
}

// Preview pasted direct image URLs.
productImageInput.addEventListener("input", renderProductImages);

// Select multiple images from your Mac.
productImageFile.addEventListener("change", () => {
    const files = Array.from(productImageFile.files || []);

    for (const file of files) {
        if (!file.type.startsWith("image/")) {
            alert(`${file.name} is not a valid image.`);
            continue;
        }

        if (file.size > 5 * 1024 * 1024) {
            alert(`${file.name} exceeds the 5 MB limit.`);
            continue;
        }

        imageEntries.push({
            type: "file",
            file
        });
    }

    productImageFile.value = "";
    renderProductImages();
});

// ==========================================
// 3. LOGIN AND DASHBOARD DISPLAY
// ==========================================

function showLogin() {
    loginSection.hidden = false;
    dashboard.hidden = true;
}

function showDashboard() {
    loginSection.hidden = true;
    dashboard.hidden = false;
}

function showError(message) {
    loginError.textContent = message;
}

function localDateStart(daysAgo = 0) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - daysAgo);

    return date.toISOString();
}

// ==========================================
// 4. CHECK ADMIN SESSION
// ==========================================

async function checkSession() {
    const { data, error } = await supabase.auth.getSession();

    if (error) {
        showLogin();
        return;
    }

    if (data.session?.user?.id === ADMIN_UID) {
        showDashboard();
        await loadDashboard();
    } else {
        showLogin();
    }
}

// ==========================================
// 5. ADMIN LOGIN
// ==========================================

loginForm.addEventListener("submit", async event => {
    event.preventDefault();
    showError("");

    const email = document.getElementById("adminEmail").value.trim();
    const password = document.getElementById("adminPassword").value;

    const submitButton = loginForm.querySelector("button");

    submitButton.disabled = true;
    submitButton.textContent = "Logging in...";

    try {
        const { data, error } =
            await supabase.auth.signInWithPassword({
                email,
                password
            });

        if (error) throw error;

        if (data.user.id !== ADMIN_UID) {
            await supabase.auth.signOut();

            throw new Error(
                "This account is not authorized as an administrator."
            );
        }

        loginForm.reset();
        showDashboard();

        await loadDashboard();

    } catch (error) {
        showError(error.message || "Login failed. Please try again.");

    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Login to Dashboard";
    }
});

// ==========================================
// 6. LOAD COMPLETE DASHBOARD
// ==========================================

async function loadDashboard() {
    await loadCustomers();

    await Promise.all([
        loadStatistics(),
        loadActivity(),
        loadProducts()
    ]);
}

// ==========================================
// 7. DASHBOARD STATISTICS
// ==========================================

async function loadStatistics() {
    const todayStart = localDateStart(0);

    const tomorrow = new Date();
    tomorrow.setHours(0, 0, 0, 0);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const sevenDaysAgo = localDateStart(6);

    const totalResult = await supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .neq("id", ADMIN_UID);

    const todayResult = await supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .neq("id", ADMIN_UID)
        .gte("created_at", todayStart)
        .lt("created_at", tomorrow.toISOString());

    const newResult = await supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .neq("id", ADMIN_UID)
        .gte("created_at", sevenDaysAgo);

    if (totalResult.error || todayResult.error || newResult.error) {
        console.error(
            "Statistics error:",
            totalResult.error,
            todayResult.error,
            newResult.error
        );
        return;
    }

    document.getElementById("totalCustomers").textContent =
        totalResult.count ?? 0;

    document.getElementById("todayCustomers").textContent =
        todayResult.count ?? 0;

    document.getElementById("newAccounts").textContent =
        newResult.count ?? 0;

    document.getElementById("affiliateOrders").textContent =
        "Not tracked yet";
}

// ==========================================
// 8. LOAD CUSTOMERS
// ==========================================

async function loadCustomers() {
    const tbody = document.getElementById("customerTableBody");
    tbody.replaceChildren();

    const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .neq("id", ADMIN_UID)
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Customer loading error:", error);
        tbody.textContent = "Could not load customers.";
        return;
    }

    customers = data || [];
    renderCustomers(customers);
}

function renderCustomers(list) {
    const tbody = document.getElementById("customerTableBody");
    tbody.replaceChildren();

    if (list.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 6;
        cell.textContent = "No customers found.";

        row.appendChild(cell);
        tbody.appendChild(row);
        return;
    }

    list.forEach(customer => {
        const row = document.createElement("tr");

        const values = [
            customer.full_name || "Not provided",
            customer.email || "Not provided",
            customer.phone || "Not provided",
            customer.city || "Not provided",
            customer.created_at
                ? new Date(customer.created_at).toLocaleDateString()
                : "Unknown"
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        const actionCell = document.createElement("td");

        const viewButton = document.createElement("button");
        viewButton.type = "button";
        viewButton.textContent = "View";

        viewButton.addEventListener("click", () => {
            const details = [
                `Name: ${customer.full_name || "Not provided"}`,
                `Email: ${customer.email || "Not provided"}`,
                `Phone: ${customer.phone || "Not provided"}`,
                `Country: ${customer.country || "Not provided"}`,
                `Date of Birth: ${customer.dob || "Not provided"}`,
                `House Address: ${customer.house_address || "Not provided"}`,
                `Street: ${customer.street || "Not provided"}`,
                `City: ${customer.city || "Not provided"}`,
                `State: ${customer.state || "Not provided"}`,
                `Pincode: ${customer.pincode || "Not provided"}`,
                `Profile Complete: ${customer.is_complete ? "Yes" : "No"}`
            ];

            alert(details.join("\n"));
        });

        actionCell.appendChild(viewButton);
        row.appendChild(actionCell);
        tbody.appendChild(row);
    });
}

// ==========================================
// 9. CUSTOMER SEARCH
// ==========================================

document.getElementById("customerSearch")
    .addEventListener("input", event => {
        const search = event.target.value.toLowerCase().trim();

        const filtered = customers.filter(customer =>
            [
                customer.full_name,
                customer.email,
                customer.phone,
                customer.city
            ].some(value =>
                (value || "").toLowerCase().includes(search)
            )
        );

        renderCustomers(filtered);
    });

// ==========================================
// 10. CUSTOMER LOGIN ACTIVITY
// ==========================================

async function loadActivity() {
    const tbody = document.getElementById("activityTableBody");
    tbody.replaceChildren();

    const { data, error } = await supabase
        .from("login_activity")
        .select("user_id, event_type, created_at")
        .order("created_at", { ascending: false })
        .limit(20);

    if (error) {
        console.error("Activity loading error:", error);
        tbody.textContent = "Could not load activity.";
        return;
    }

    if (!data || data.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 3;
        cell.textContent = "No activity recorded yet.";

        row.appendChild(cell);
        tbody.appendChild(row);
        return;
    }

    data.forEach(activity => {
        const customer = customers.find(
            item => item.id === activity.user_id
        );

        const row = document.createElement("tr");

        [
            customer?.full_name || activity.user_id,
            activity.event_type || "Activity",
            activity.created_at
                ? new Date(activity.created_at).toLocaleString()
                : "Unknown"
        ].forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        tbody.appendChild(row);
    });
}

// ==========================================
// 11. ADMIN LOGOUT
// ==========================================

logoutBtn.addEventListener("click", async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
        alert("Logout failed: " + error.message);
        return;
    }

    showLogin();
});

// ==========================================
// 12. LOAD PRODUCTS
// ==========================================

async function loadProducts() {
    const tbody = document.getElementById("productTableBody");
    tbody.replaceChildren();

    const { data, error } = await supabase
        .from("products")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Product loading error:", error);
        tbody.textContent = "Could not load products: " + error.message;
        return;
    }

    if (!data || data.length === 0) {
        tbody.textContent = "No products added yet.";
        return;
    }

    data.forEach(product => {
        const row = document.createElement("tr");

        [
            product.name,
            product.category || "-",
            product.price == null ? "-" : "₹" + product.price,
            product.is_published ? "Published" : "Unpublished"
        ].forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        const actions = document.createElement("td");

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.textContent = "Edit";

        editBtn.addEventListener("click", () => {
            editProduct(product);
        });

        const statusBtn = document.createElement("button");
        statusBtn.type = "button";
        statusBtn.textContent = product.is_published
            ? "Unpublish"
            : "Publish";

        statusBtn.addEventListener("click", () => {
            toggleProductStatus(product);
        });

        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.textContent = "Delete";

        deleteBtn.addEventListener("click", () => {
            deleteProduct(product.id);
        });

        actions.append(editBtn, statusBtn, deleteBtn);

        row.appendChild(actions);
        tbody.appendChild(row);
    });
}

// ==========================================
// 13. ADD OR UPDATE PRODUCT
// ==========================================

document.getElementById("productForm")
    .addEventListener("submit", async event => {
        event.preventDefault();

        const id = document.getElementById("productId").value;
        const saveBtn = document.getElementById("saveProductBtn");

        saveBtn.disabled = true;
        saveBtn.textContent = "Uploading images...";

        try {
            const imageUrls = [];

            // Upload selected files and preserve existing image URLs.
            for (const entry of imageEntries) {
                if (entry.type === "url") {
                    if (entry.value && !imageUrls.includes(entry.value)) {
                        imageUrls.push(entry.value);
                    }
                    continue;
                }

                if (entry.type === "file") {
                    const file = entry.file;

                    if (!file.type.startsWith("image/")) {
                        throw new Error(
                            `${file.name} is not a valid image file.`
                        );
                    }

                    if (file.size > 5 * 1024 * 1024) {
                        throw new Error(
                            `${file.name} exceeds the 5 MB limit.`
                        );
                    }

                    const safeName = file.name.replace(
                        /[^a-zA-Z0-9._-]/g,
                        "_"
                    );

                    const uniqueName =
                        `${Date.now()}-${Math.random().toString(36).slice(2)}-${safeName}`;

                    const filePath = `products/${uniqueName}`;

                    const { data: uploadData, error: uploadError } =
                        await supabase.storage
                            .from("pickora-products")
                            .upload(filePath, file, {
                                contentType: file.type,
                                upsert: false
                            });

                    if (uploadError) throw uploadError;

                    const { data: publicData } = supabase.storage
                        .from("pickora-products")
                        .getPublicUrl(uploadData.path);

                    if (publicData?.publicUrl) {
                        imageUrls.push(publicData.publicUrl);
                    }
                }
            }

            // Include a pasted direct image URL.
            const pastedUrl = productImageInput.value.trim();

            if (pastedUrl && !imageUrls.includes(pastedUrl)) {
                imageUrls.push(pastedUrl);
            }

            const product = {
                name: document.getElementById("productName").value.trim(),

                category:
                    document.getElementById("productCategory").value.trim() || null,

                price: document.getElementById("productPrice").value
                    ? Number(document.getElementById("productPrice").value)
                    : null,

                image_url: imageUrls[0] || null,
                image_urls: imageUrls,

                amazon_url:
                    document.getElementById("productAmazon").value.trim(),

                description:
                    document.getElementById("productDescription").value.trim() || null,

                is_published:
                    document.getElementById("productPublished").checked,

                updated_at: new Date().toISOString()
            };

            let result;

            if (id) {
                result = await supabase
                    .from("products")
                    .update(product)
                    .eq("id", Number(id));
            } else {
                result = await supabase
                    .from("products")
                    .insert(product);
            }

            if (result.error) throw result.error;

            alert(id
                ? "Product updated successfully!"
                : "Product added successfully!"
            );

            document.getElementById("productForm").reset();
            document.getElementById("productId").value = "";

            imageEntries = [];
            productImageInput.value = "";
            productImageFile.value = "";

            renderProductImages();

            await loadProducts();

        } catch (error) {
            console.error("Product save error:", error);
            alert("Could not save product: " + error.message);

        } finally {
            saveBtn.disabled = false;
            saveBtn.textContent = "Save Product";
        }
    });

// ==========================================
// 14. EDIT PRODUCT
// ==========================================

function editProduct(product) {
    document.getElementById("productId").value = product.id;

    document.getElementById("productName").value =
        product.name || "";

    document.getElementById("productCategory").value =
        product.category || "";

    document.getElementById("productPrice").value =
        product.price ?? "";

    const savedImages =
        Array.isArray(product.image_urls) && product.image_urls.length
            ? product.image_urls
            : (product.image_url ? [product.image_url] : []);

    imageEntries = savedImages.map(url => ({
        type: "url",
        value: url
    }));

    productImageInput.value = "";
    productImageFile.value = "";

    renderProductImages();

    document.getElementById("productAmazon").value =
        product.amazon_url || "";

    document.getElementById("productDescription").value =
        product.description || "";

    document.getElementById("productPublished").checked =
        product.is_published;

    document.getElementById("saveProductBtn").textContent =
        "Update Product";

    document.getElementById("productForm").scrollIntoView({
        behavior: "smooth"
    });
}

// ==========================================
// 15. PUBLISH OR UNPUBLISH PRODUCT
// ==========================================

async function toggleProductStatus(product) {
    const { error } = await supabase
        .from("products")
        .update({
            is_published: !product.is_published,
            updated_at: new Date().toISOString()
        })
        .eq("id", product.id);

    if (error) {
        alert("Could not update status: " + error.message);
        return;
    }

    await loadProducts();
}


// ==========================================
// 16. DELETE PRODUCT
// ==========================================

async function deleteProduct(id) {
    if (!confirm("Are you sure you want to delete this product?")) {
        return;
    }

    const deleteId = Number(id);

    if (!Number.isInteger(deleteId) || deleteId <= 0) {
        alert("Invalid product ID.");
        return;
    }

    try {
        const { data, error } = await supabase
            .from("products")
            .delete()
            .eq("id", deleteId)
            .select("id, name");

        if (error) {
            throw error;
        }

        if (!data || data.length === 0) {
            throw new Error(
                "Product was not deleted. Please check your admin login and Supabase permissions."
            );
        }

        console.log("Deleted product:", data[0]);

        // Refresh the admin product list.
        await loadProducts();

        alert(`"${data[0].name}" deleted successfully!`);

    } catch (error) {
        console.error("Product deletion error:", error);
        alert("Delete failed: " + error.message);
    }
}


// ==========================================
// 17. CANCEL PRODUCT EDITING
// ==========================================

document.getElementById("cancelEditBtn")
    .addEventListener("click", () => {
        document.getElementById("productForm").reset();
        document.getElementById("productId").value = "";

        imageEntries = [];
        productImageInput.value = "";
        productImageFile.value = "";

        renderProductImages();

        document.getElementById("saveProductBtn").textContent =
            "Save Product";
    });

// ==========================================
// 18. START ADMIN DASHBOARD
// ==========================================

renderProductImages();
checkSession();
