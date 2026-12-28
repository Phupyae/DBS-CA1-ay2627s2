let allProducts = [];

document.addEventListener("DOMContentLoaded", () => {
  const username = localStorage.getItem("username") || "User";
  document.getElementById("navUsername").textContent = username;

  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }
  loadProducts();

  // /product/retrieve?id=5 opens that product's reviews and comments directly
  const productId = new URLSearchParams(window.location.search).get("id");
  if (productId) {
    showProductDetail(productId);
  }
});

// Back/forward buttons switch between the list and a single product
window.addEventListener("popstate", () => {
  const productId = new URLSearchParams(window.location.search).get("id");
  if (productId) {
    showProductDetail(productId, false);
  } else {
    showProductList(false);
  }
});

// =============================================================
// Create a comment (parentCommentId = null) or a reply (parentCommentId = id).
// create_comment in the database decides whether this member is allowed;
// its message is shown under the review.
// =============================================================
function createComment(reviewId, parentCommentId, textarea) {
  const token = localStorage.getItem("token");

  fetch("/api/comment/create", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      reviewId: reviewId,
      parentCommentId: parentCommentId,
      commentText: textarea.value,
    }),
  })
    .then(function (response) {
      return response.json();
    })
    .then(function (data) {
      if (data.success) {
        loadComments(reviewId, data.message, "success");
      } else {
        showReviewMessage(reviewId, data.message, "error");
      }
    })
    .catch(function (error) {
      console.error(error);
      showReviewMessage(reviewId, "Could not reach the server. Please try again.", "error");
    });
}

// =============================================================
// Delete one of your own comments (soft delete in the database:
// replies under it stay and it is shown as "[deleted]").
// =============================================================
function deleteComment(reviewId, commentId) {
  const token = localStorage.getItem("token");

  fetch("/api/comment/delete", {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ commentId: commentId }),
  })
    .then(function (response) {
      return response.json();
    })
    .then(function (data) {
      if (data.success) {
        loadComments(reviewId, data.message, "success");
      } else {
        showReviewMessage(reviewId, data.message, "error");
      }
    })
    .catch(function (error) {
      console.error(error);
      showReviewMessage(reviewId, "Could not reach the server. Please try again.", "error");
    });
}

async function loadProducts() {
  const token = localStorage.getItem("token");
  try {
    const res = await fetch("/api/product/retrieve/all", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (data.success) {
      allProducts = data.products;
      renderProducts(allProducts);
    } else {
      showError(data.message);
    }
  } catch (err) {
    showError("Failed to load products. Please try again.");
  }
}

function renderProducts(products) {
  const grid = document.getElementById("productGrid");
  const countEl = document.getElementById("productCount");

  countEl.textContent = `Showing ${products.length} product${products.length !== 1 ? "s" : ""}`;

  if (products.length === 0) {
    grid.innerHTML = `
      <div class="no-results">
        <div class="no-results-icon">🔍</div>
        <h3>No products found</h3>
        <p>Try adjusting your search or filter.</p>
      </div>`;
    return;
  }

  grid.innerHTML = products.map((p) => {
    const stockClass = p.stockQuantity === 0 ? "out" : p.stockQuantity < 20 ? "low" : "";
    const stockLabel = p.stockQuantity === 0 ? "Out of Stock" : `${p.stockQuantity} in stock`;
    return `
      <div class="product-card">
        <div class="product-image-wrapper">
          <div class="product-image-placeholder">🍶</div>
          <span class="product-type-badge">${p.productType || "Bottle"}</span>
        </div>
        <div class="product-body">
          <div class="product-name">${p.name}</div>
          <div class="product-description">${p.description || "No description available."}</div>
          <div class="product-country">🌏 Made in ${p.country || "N/A"}</div>
          <div class="product-meta">
            <span class="product-price">S$${parseFloat(p.unitPrice).toFixed(2)}</span>
            <span class="product-stock ${stockClass}">${stockLabel}</span>
          </div>
          <button class="btn-review" onclick="goToReview(${p.id}, '${encodeURIComponent(p.name)}')">
            ✍️ Write a Review
          </button>
          <button class="btn-review btn-secondary" onclick="showProductDetail(${p.id})">
            💬 Reviews &amp; Comments
          </button>
        </div>
      </div>`;
  }).join("");
}

function filterProducts() {
  const search = document.getElementById("searchInput").value.toLowerCase();
  const category = document.getElementById("categoryFilter").value;
  const sort = document.getElementById("sortFilter").value;

  let filtered = allProducts.filter((p) => {
    const matchSearch =
      p.name.toLowerCase().includes(search) ||
      (p.description && p.description.toLowerCase().includes(search));
    const matchCategory = !category || p.productType === category;
    return matchSearch && matchCategory;
  });

  if (sort === "price-asc") filtered.sort((a, b) => a.unitPrice - b.unitPrice);
  else if (sort === "price-desc") filtered.sort((a, b) => b.unitPrice - a.unitPrice);
  else if (sort === "name-asc") filtered.sort((a, b) => a.name.localeCompare(b.name));

  renderProducts(filtered);
}

// =============================================================
// Single product: reviews with their comments
// =============================================================
function showProductDetail(productId, addToHistory = true) {
  const token = localStorage.getItem("token");

  if (addToHistory) {
    history.pushState(null, "", `/product/retrieve?id=${productId}`);
  }
  document.getElementById("productList").classList.add("hidden");
  document.getElementById("productDetail").classList.remove("hidden");
  document.getElementById("message").className = "message hidden";
  document.getElementById("detailReviews").textContent = "Loading reviews...";

  fetch(`/api/product/retrieve/${productId}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
    .then(function (response) {
      return response.json();
    })
    .then(function (data) {
      if (data.success) {
        renderProductDetail(data.product, data.reviews);
      } else {
        showError(data.message);
        document.getElementById("detailReviews").textContent = "";
      }
    })
    .catch(function (error) {
      console.error(error);
      showError("Failed to load the product. Please try again.");
    });
}

function showProductList(addToHistory = true) {
  if (addToHistory) {
    history.pushState(null, "", "/product/retrieve");
  }
  document.getElementById("productDetail").classList.add("hidden");
  document.getElementById("productList").classList.remove("hidden");
  document.getElementById("message").className = "message hidden";
}

function renderProductDetail(product, reviews) {
  // textContent, not innerHTML, so user text is never run as HTML
  document.getElementById("detailName").textContent = product.name;
  document.getElementById("detailDescription").textContent = product.description || "No description available.";
  document.getElementById("detailPrice").textContent = `S$${parseFloat(product.unitPrice).toFixed(2)}`;

  const list = document.getElementById("detailReviews");
  list.innerHTML = "";

  if (reviews.length === 0) {
    list.textContent = "No reviews for this product yet.";
    return;
  }

  reviews.forEach(function (review) {
    const card = document.createElement("div");
    card.className = "detail-review";

    const author = document.createElement("div");
    author.className = "detail-review-author";
    author.textContent = review.memberUsername;

    const rating = document.createElement("div");
    rating.className = "review-stars";
    rating.textContent = "★".repeat(review.rating) + "☆".repeat(5 - review.rating) + ` (${review.rating}/5)`;

    const text = document.createElement("p");
    text.className = "detail-review-text";
    text.textContent = review.reviewText || "(No review text)";

    const date = document.createElement("small");
    date.className = "comment-date"; // reuse the grey date style from comments
    date.textContent = "Last Updated: " + review.updatedAt;

    // Comments section of this review
    const commentsBox = document.createElement("div");
    commentsBox.className = "comments";

    const heading = document.createElement("div");
    heading.className = "comments-heading";
    heading.textContent = "Comments";

    const message = document.createElement("div");
    message.id = `reviewMessage-${review.id}`;
    message.className = "message hidden";

    const commentList = document.createElement("div");
    commentList.id = `comments-${review.id}`;
    commentList.textContent = "Loading comments...";

    // Top-level comment form (create_comment refuses it for the review author)
    const form = buildCommentForm(review.id, null, "Write a comment...", "Comment");

    commentsBox.append(heading, message, commentList, form);
    card.append(author, rating, text, date, commentsBox);
    list.appendChild(card);

    loadComments(review.id);
  });
}

// Gets the comment tree of one review from get_comments and draws it.
// Optional message is shown after a comment was posted or deleted.
function loadComments(reviewId, messageText, messageType) {
  const token = localStorage.getItem("token");

  fetch(`/api/comment/retrieve/${reviewId}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
    .then(function (response) {
      return response.json();
    })
    .then(function (data) {
      if (data.success) {
        renderComments(reviewId, data.comments);
        if (messageText) {
          showReviewMessage(reviewId, messageText, messageType);
        } else {
          hideReviewMessage(reviewId);
        }
      } else {
        showReviewMessage(reviewId, data.message, "error");
      }
    })
    .catch(function (error) {
      console.error(error);
      showReviewMessage(reviewId, "Could not load comments.", "error");
    });
}

// get_comments returns the comments already in tree order with a depth,
// so each comment is indented by its depth to show the nesting.
function renderComments(reviewId, comments) {
  const list = document.getElementById(`comments-${reviewId}`);
  list.innerHTML = "";

  if (comments.length === 0) {
    list.className = "comment-empty";
    list.textContent = "No comments yet.";
    return;
  }
  list.className = "comment-list";

  comments.forEach(function (comment) {
    const item = document.createElement("div");
    item.className = "comment" + (comment.isDeleted ? " comment-deleted" : "");
    item.style.marginLeft = `${Math.min(comment.depth, 6) * 28}px`;

    const header = document.createElement("div");
    header.className = "comment-header";

    const name = document.createElement("strong");
    name.textContent = comment.isDeleted ? "[deleted]" : comment.username;
    header.appendChild(name);

    if (comment.isReviewAuthor && !comment.isDeleted) {
      const badge = document.createElement("span");
      badge.className = "author-badge";
      badge.textContent = "Review author";
      header.appendChild(badge);
    }

    const date = document.createElement("span");
    date.className = "comment-date";
    date.textContent = comment.createdAt;   // already formatted by get_comments
    header.appendChild(date);

    const text = document.createElement("p");
    text.className = "comment-text";
    text.textContent = comment.isDeleted ? "This comment was deleted." : comment.commentText;

    item.append(header, text);

    if (!comment.isDeleted) {
      const actions = document.createElement("div");
      actions.className = "comment-actions";

      const replyForm = buildCommentForm(reviewId, comment.commentId, `Reply to ${comment.username}...`, "Reply");
      replyForm.classList.add("hidden");

      const replyBtn = document.createElement("button");
      replyBtn.className = "btn-link";
      replyBtn.textContent = "Reply";
      replyBtn.addEventListener("click", function () {
        replyForm.classList.toggle("hidden");
      });
      actions.appendChild(replyBtn);

      // isOwn comes from get_comments; delete_comment still checks ownership
      if (comment.isOwn) {
        const deleteBtn = document.createElement("button");
        deleteBtn.className = "btn-link btn-link-danger";
        deleteBtn.textContent = "Delete";
        deleteBtn.addEventListener("click", function () {
          deleteComment(reviewId, comment.commentId);
        });
        actions.appendChild(deleteBtn);
      }

      item.append(actions, replyForm);
    }

    list.appendChild(item);
  });
}

// A textarea and a button; used for top-level comments and for replies
function buildCommentForm(reviewId, parentCommentId, placeholder, buttonText) {
  const form = document.createElement("div");
  form.className = "comment-form";

  const textarea = document.createElement("textarea");
  textarea.placeholder = placeholder;
  textarea.rows = 2;

  const button = document.createElement("button");
  button.className = "btn-review btn-small";
  button.textContent = buttonText;
  button.addEventListener("click", function () {
    createComment(reviewId, parentCommentId, textarea);
  });

  form.append(textarea, button);
  return form;
}

function showReviewMessage(reviewId, text, type) {
  const el = document.getElementById(`reviewMessage-${reviewId}`);
  el.textContent = text;
  el.className = `message ${type}`;
}

function hideReviewMessage(reviewId) {
  document.getElementById(`reviewMessage-${reviewId}`).className = "message hidden";
}

function goToReview(productId, productName) {
  localStorage.setItem("selectedProductId", productId);
  localStorage.setItem("selectedProductName", decodeURIComponent(productName));
  window.location.href = "/review/create";
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}

function showError(msg) {
  const el = document.getElementById("message");
  el.textContent = msg;
  el.className = "message error";
}