document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");
    if (!token) {
        window.location.href = "/auth/login";
        return;
    }
    const username = localStorage.getItem("username") || "User";
    document.getElementById("navUsername").textContent = username;

    // The product page's "Write a Review" button saves these before redirecting here
    const productId = localStorage.getItem("selectedProductId");
    const productName = localStorage.getItem("selectedProductName");

    if (!productId) {
        showMessage("Please choose a product from the Products page first.", "error");
        document.getElementById("reviewForm").classList.add("hidden");
        return;
    }
    document.getElementById("productName").textContent = productName || `Product #${productId}`;

    document.getElementById("reviewForm").addEventListener("submit", (event) => {
        event.preventDefault(); // stop the browser from reloading the page
        createReview(productId);
    });
});

function createReview(productId) {
    const token = localStorage.getItem("token");
    const rating = document.getElementById("rating").value;
    const reviewText = document.getElementById("reviewText").value;

    // No validation here on purpose: create_review in the database checks everything,
    // and its message is shown below.
    fetch("/api/review/create", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
            productId: productId,
            rating: rating === "" ? null : rating,
            reviewText: reviewText,
        }),
    })
        .then(function (response) {
            return response.json();
        })
        .then(function (data) {
            if (data.success) {
                // My Reviews reads this message and shows it after the redirect
                localStorage.setItem("reviewFlashMessage", data.message);
                localStorage.removeItem("selectedProductId");
                localStorage.removeItem("selectedProductName");
                window.location.href = "/review/retrieve/all";
            } else {
                showMessage(data.message, "error");
            }
        })
        .catch(function (error) {
            console.error(error);
            showMessage("Could not reach the server. Please try again.", "error");
        });
}

function showMessage(text, type) {
    const el = document.getElementById("message");
    el.textContent = text; // textContent, not innerHTML, so text is never run as HTML
    el.className = `message ${type}`;
}

function logout() {
    localStorage.clear();
    window.location.href = "/auth/login";
}