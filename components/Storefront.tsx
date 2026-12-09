"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ExternalLink,
  Globe,
  MapPin,
  Minus,
  Moon,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Sun,
  Truck,
  X,
  Tag,
  Check,
} from "lucide-react";
import {
  bestsellers,
  catalog,
  categoryName,
  discountPercent,
  effectivePrice,
  formatMnt,
  productUrl,
  saleProducts,
  topCategories,
  type Product,
} from "@/lib/catalog";
import { STORE } from "@/lib/store";

interface CartItem {
  product: Product;
  qty: number;
}

const HERO_ITEMS = bestsellers.slice(0, 4);

export default function Storefront() {
  const [theme, setTheme] = useState<"day" | "night">("day");
  const [heroIdx, setHeroIdx] = useState(0);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [search, setSearch] = useState("");
  const [selectedCat, setSelectedCat] = useState<number | "all">("all");
  const [onlySale, setOnlySale] = useState(false);
  const [sortBy, setSortBy] = useState<"featured" | "sale" | "price-asc" | "price-desc">("featured");
  const [visibleCount, setVisibleCount] = useState(24);
  const [branchCity, setBranchCity] = useState<string>("Бүгд");

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [zoneId, setZoneId] = useState<number>(STORE.deliveryZones[0].id);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);

  // Sync theme and cart on mount
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const attr = document.documentElement.getAttribute("data-theme");
      if (attr === "day" || attr === "night") {
        setTheme(attr);
      }
      try {
        const raw = localStorage.getItem("gunju-cart");
        if (raw) {
          const parsed = JSON.parse(raw) as { id: number; qty: number }[];
          const restored = parsed
            .map((item) => {
              const product = catalog.products.find((p) => p.id === item.id);
              return product ? { product, qty: Math.max(1, item.qty) } : null;
            })
            .filter((x): x is CartItem => Boolean(x));
          setCart(restored);
        }
      } catch {
        // ignore storage errors
      }
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  // Persist cart
  useEffect(() => {
    try {
      localStorage.setItem(
        "gunju-cart",
        JSON.stringify(cart.map((c) => ({ id: c.product.id, qty: c.qty })))
      );
    } catch {
      // ignore
    }
  }, [cart]);

  // Auto-cycle hero spotlight (respecting reduced motion)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || HERO_ITEMS.length < 2) return;
    const timer = window.setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % HERO_ITEMS.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, []);

  // Scroll reveal observer
  useEffect(() => {
    const nodes = document.querySelectorAll<HTMLElement>(".reveal");
    if (!("IntersectionObserver" in window)) {
      nodes.forEach((n) => n.classList.add("is-visible"));
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    nodes.forEach((n) => obs.observe(n));
    return () => obs.disconnect();
  }, []);

  const toggleTheme = () => {
    const next = theme === "day" ? "night" : "day";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("gunju-theme", next);
    } catch {
      // ignore
    }
  };

  const handleStageMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 14, ry: x * 16 });
  };

  const resetStage = () => setTilt({ rx: 0, ry: 0 });

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2400);
  };

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [...prev, { product, qty: 1 }];
    });
    showToast(`«${product.name}» сагсанд нэмэгдлээ`);
  };

  const updateQty = (id: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.product.id === id ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  };

  const openModal = (product: Product) => {
    setActiveProduct(product);
    setActiveImgIdx(0);
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = catalog.products.filter((p) => {
      if (selectedCat !== "all" && !p.categories.includes(selectedCat)) return false;
      if (onlySale && !p.sale) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.sku.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    if (sortBy === "sale") {
      return [...list].sort((a, b) => (discountPercent(b) ?? 0) - (discountPercent(a) ?? 0));
    }
    if (sortBy === "price-asc") {
      return [...list].sort((a, b) => effectivePrice(a) - effectivePrice(b));
    }
    if (sortBy === "price-desc") {
      return [...list].sort((a, b) => effectivePrice(b) - effectivePrice(a));
    }
    return list;
  }, [search, selectedCat, onlySale, sortBy]);

  const totalItems = cart.reduce((sum, i) => sum + i.qty, 0);
  const subtotal = cart.reduce((sum, i) => sum + effectivePrice(i.product) * i.qty, 0);
  const selectedZone = STORE.deliveryZones.find((z) => z.id === zoneId) ?? STORE.deliveryZones[0];
  const deliveryFee =
    subtotal === 0
      ? 0
      : selectedZone.id === 1020 && subtotal >= 200000
      ? 0
      : selectedZone.fee;
  const grandTotal = subtotal + deliveryFee;

  const heroProduct = HERO_ITEMS[heroIdx] ?? catalog.products[0];
  const heroDiscount = heroProduct ? discountPercent(heroProduct) : null;

  const branchCities = ["Бүгд", "Улаанбаатар", "Дархан", "Эрдэнэт", "Дорнод"];
  const visibleBranches =
    branchCity === "Бүгд"
      ? STORE.branches
      : STORE.branches.filter((b) => b.city === branchCity);

  return (
    <div style={{ position: "relative", minHeight: "100vh" }}>
      {/* Ambient animated background */}
      <div className="ambient-bg" aria-hidden="true">
        <div className="ambient-orb orb-1" />
        <div className="ambient-orb orb-2" />
      </div>

      {/* Header */}
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 40,
          backdropFilter: "blur(18px)",
          background: "var(--glass)",
          color: "#fff3f8",
          borderBottom: "1px solid rgba(255, 111, 163, 0.25)",
        }}
      >
        <div
          style={{
            maxWidth: 1280,
            margin: "0 auto",
            padding: "0.75rem 1rem",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
          }}
        >
          <a href="#top" style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
            <img
              src={STORE.logo}
              alt={STORE.name}
              width={38}
              height={38}
              style={{
                borderRadius: "11px",
                objectFit: "cover",
                border: "1px solid rgba(255, 111, 163, 0.45)",
              }}
            />
            <div>
              <div style={{ fontWeight: 700, letterSpacing: "0.08em", fontSize: "1rem" }}>
                {STORE.shortName}
              </div>
              <div style={{ fontSize: "0.7rem", color: "#e8bfd0" }}>
                Flagship Beauty Store
              </div>
            </div>
          </a>

          <nav
            aria-label="Үндсэн цэс"
            className="desktop-nav"
            style={{
              fontSize: "0.88rem",
              fontWeight: 500,
            }}
          >
            <a href="#why-upgrade">Давуу тал</a>
            <a href="#deals">Хямдрал ({saleProducts.length})</a>
            <a href="#catalog">Каталог</a>
            <a href="#branches">11 Салбар</a>
          </nav>

          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "day" ? "Шөнийн горим руу шилжих" : "Өдрийн горим руу шилжих"}
              style={{
                padding: "0.5rem 0.7rem",
                borderRadius: "999px",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.35rem",
                fontSize: "0.8rem",
                background: "rgba(255, 255, 255, 0.1)",
                border: "1px solid rgba(255, 255, 255, 0.2)",
                color: "#fff3f8",
                cursor: "pointer",
              }}
            >
              {theme === "day" ? <Moon size={15} /> : <Sun size={15} />}
              <span>{theme === "day" ? "Шөнө" : "Өдөр"}</span>
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="btn-primary"
              style={{
                padding: "0.5rem 0.9rem",
                borderRadius: "999px",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.45rem",
                fontSize: "0.84rem",
                fontWeight: 600,
              }}
            >
              <ShoppingBag size={15} />
              <span>Сагс</span>
              {totalItems > 0 && (
                <span
                  style={{
                    background: "rgba(255,255,255,0.25)",
                    padding: "0.06rem 0.44rem",
                    borderRadius: "999px",
                    fontSize: "0.76rem",
                  }}
                >
                  {totalItems}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main id="top" style={{ position: "relative", zIndex: 1 }}>
        {/* Bold Luxury Hero Banner (Mobile-First, Zero Washed-Out White) */}
        <section className="hero-banner">
          <div
            style={{
              maxWidth: 1280,
              margin: "0 auto",
              padding: "2.4rem 1.15rem 2.8rem",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
              gap: "2rem",
              alignItems: "center",
            }}
          >
            <div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.45rem",
                  padding: "0.38rem 0.85rem",
                  borderRadius: "999px",
                  background: "rgba(255, 61, 127, 0.22)",
                  border: "1px solid rgba(255, 111, 163, 0.45)",
                  color: "#ffd0e2",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  marginBottom: "1rem",
                }}
              >
                <Sparkles size={14} />
                <span>Gunju Beauty · Шинэ үеийн онлайн дэлгүүр</span>
              </div>

              <h1
                style={{
                  fontSize: "clamp(2rem, 5.2vw, 3.65rem)",
                  lineHeight: 1.08,
                  letterSpacing: "-0.025em",
                  margin: "0 0 1rem",
                  fontWeight: 700,
                  color: "#fff5f9",
                }}
              >
                Хуучин загвараас{" "}
                <span
                  style={{
                    background: "linear-gradient(120deg, #ff6fa3, #f5c38e)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                  }}
                >
                  борлуулалт өсгөх
                </span>{" "}
                люкс дэлгүүр рүү
              </h1>

              <p
                style={{
                  fontSize: "0.98rem",
                  lineHeight: 1.65,
                  color: "#e8bfd0",
                  maxWidth: 520,
                  margin: "0 0 1.5rem",
                }}
              >
                Гар утсаар ороход шууд анхаарал татах 3D үзүүлэн, 1 товшилтоор сагслах хурд,
                QPay + И-Баримт + 11 салбарын нэгдсэн систем. <strong style={{ color: "#fff" }}>Gunju</strong>-ийн{" "}
                <strong style={{ color: "#fff" }}>{catalog.products.length} бүтээгдэхүүнийг</strong> илүү өндөр
                хөрвүүлэлттэй борлуулах шинэ туршлага.
              </p>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1.6rem" }}>
                <a
                  href="#why-upgrade"
                  className="btn-primary pulse-glow"
                  style={{
                    padding: "0.85rem 1.45rem",
                    borderRadius: "999px",
                    fontWeight: 700,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.45rem",
                    fontSize: "0.92rem",
                  }}
                >
                  <span>Яагаад илүү вэ?</span>
                  <ArrowRight size={16} />
                </a>
                <a
                  href="#catalog"
                  style={{
                    padding: "0.85rem 1.35rem",
                    borderRadius: "999px",
                    fontWeight: 600,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.45rem",
                    fontSize: "0.92rem",
                    background: "rgba(255, 255, 255, 0.1)",
                    border: "1px solid rgba(255, 255, 255, 0.24)",
                    color: "#fff5f9",
                  }}
                >
                  <Tag size={15} />
                  <span>Каталог турших</span>
                </a>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                  gap: "0.65rem",
                  maxWidth: 440,
                }}
              >
                {[
                  { label: "Бүтээгдэхүүн", value: `${catalog.products.length}+` },
                  { label: "Салбар дэлгүүр", value: "11" },
                  { label: "Онцгой хямдрал", value: `${saleProducts.length}` },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    style={{
                      background: "rgba(255, 255, 255, 0.08)",
                      border: "1px solid rgba(255, 111, 163, 0.28)",
                      borderRadius: "14px",
                      padding: "0.75rem 0.8rem",
                    }}
                  >
                    <div style={{ fontSize: "1.25rem", fontWeight: 700, color: "#ff85b3" }}>
                      {stat.value}
                    </div>
                    <div style={{ fontSize: "0.74rem", color: "#e8bfd0" }}>{stat.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Interactive 3D Product Showcase Stage (Auto-3D on Mobile + Pointer Tilt on Desktop) */}
            {heroProduct && (
              <div
                ref={stageRef}
                onMouseMove={handleStageMove}
                onMouseLeave={resetStage}
                className="hero-stage-wrap"
                style={{ position: "relative", padding: "0.5rem 0" }}
              >
                <div
                  className="hero-stage"
                  style={{
                    transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                    background: "rgba(38, 12, 28, 0.84)",
                    border: "1px solid rgba(255, 111, 163, 0.42)",
                    borderRadius: "26px",
                    padding: "1.35rem",
                    boxShadow: "0 28px 64px -18px rgba(0, 0, 0, 0.65)",
                    position: "relative",
                    overflow: "hidden",
                    color: "#fff5f9",
                  }}
                >
                  {/* Decorative orbital ring */}
                  <div
                    className="hero-ring"
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      width: 310,
                      height: 310,
                      borderRadius: "999px",
                      border: "1px dashed rgba(255, 111, 163, 0.35)",
                      top: "50%",
                      left: "50%",
                      marginTop: -155,
                      marginLeft: -155,
                      pointerEvents: "none",
                    }}
                  />

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      position: "relative",
                      zIndex: 2,
                      marginBottom: "0.65rem",
                    }}
                  >
                    <span
                      className="float-slow"
                      style={{
                        background: "linear-gradient(135deg, #d81b60, #ff4d8d)",
                        color: "#fff7fa",
                        padding: "0.32rem 0.8rem",
                        borderRadius: "999px",
                        fontSize: "0.76rem",
                        fontWeight: 700,
                      }}
                    >
                      ★ Шилдэг борлуулалт
                    </span>
                    {heroDiscount && (
                      <span
                        className="float-delayed"
                        style={{
                          background: "rgba(245, 195, 142, 0.18)",
                          border: "1px solid rgba(245, 195, 142, 0.5)",
                          color: "#ffd9b3",
                          padding: "0.32rem 0.75rem",
                          borderRadius: "999px",
                          fontSize: "0.8rem",
                          fontWeight: 700,
                        }}
                      >
                        -{heroDiscount}%
                      </span>
                    )}
                  </div>

                  <div
                    onClick={() => openModal(heroProduct)}
                    style={{
                      position: "relative",
                      zIndex: 2,
                      aspectRatio: "4 / 3",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                      marginBottom: "0.85rem",
                    }}
                  >
                    <img
                      src={heroProduct.images[0]}
                      alt={heroProduct.name}
                      style={{
                        maxHeight: "100%",
                        maxWidth: "100%",
                        objectFit: "contain",
                        borderRadius: "16px",
                        filter: "drop-shadow(0 18px 26px rgba(0, 0, 0, 0.45))",
                      }}
                    />
                  </div>

                  <div
                    style={{
                      position: "relative",
                      zIndex: 2,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-end",
                      gap: "0.75rem",
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: "0.76rem", color: "#e8bfd0", marginBottom: 3 }}>
                        {categoryName(heroProduct.categories[0]) || "Gunju Bestseller"}
                      </div>
                      <div style={{ fontSize: "1.08rem", fontWeight: 700 }}>{heroProduct.name}</div>
                      <div style={{ display: "flex", alignItems: "baseline", gap: "0.55rem", marginTop: 3 }}>
                        <span style={{ fontSize: "1.2rem", fontWeight: 700, color: "#ff85b3" }}>
                          {formatMnt(effectivePrice(heroProduct))}
                        </span>
                        {heroProduct.sale && heroProduct.price && (
                          <span
                            style={{
                              fontSize: "0.84rem",
                              color: "#c99bb0",
                              textDecoration: "line-through",
                            }}
                          >
                            {formatMnt(heroProduct.price)}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => addToCart(heroProduct)}
                      className="btn-primary"
                      style={{
                        padding: "0.62rem 1.05rem",
                        borderRadius: "999px",
                        fontSize: "0.84rem",
                        fontWeight: 600,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.35rem",
                      }}
                    >
                      <Plus size={15} />
                      <span>Сагсанд</span>
                    </button>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      gap: "0.45rem",
                      marginTop: "1rem",
                      position: "relative",
                      zIndex: 2,
                    }}
                  >
                    {HERO_ITEMS.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setHeroIdx(idx)}
                        aria-label={`Онцлох бараа ${idx + 1}: ${item.name}`}
                        style={{
                          flex: 1,
                          height: 6,
                          borderRadius: "999px",
                          border: "none",
                          cursor: "pointer",
                          background: idx === heroIdx ? "#ff6fa3" : "rgba(255,255,255,0.22)",
                          transition: "background-color 0.25s ease",
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Animated Marquee Strip */}
        <div
          style={{
            borderTop: "1px solid var(--border)",
            borderBottom: "1px solid var(--border)",
            background: "var(--bg-elevated)",
            padding: "0.9rem 0",
            overflow: "hidden",
          }}
        >
          <div className="marquee-track">
            {[0, 1].map((dup) => (
              <div
                key={dup}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "2.5rem",
                  fontSize: "0.9rem",
                  fontWeight: 600,
                  color: "var(--ink-muted)",
                  whiteSpace: "nowrap",
                }}
              >
                <span>✦ 282+ Албан ёсны бүтээгдэхүүн</span>
                <span>✦ Улаанбаатар ба орон нутгийн 11 салбар</span>
                <span>✦ {saleProducts.length} Хямдралтай бүтээгдэхүүн</span>
                <span>✦ 24–72 цагийн найдвартай хүргэлт</span>
                <span>✦ QPay шуурхай төлбөр</span>
              </div>
            ))}
          </div>
        </div>

        {/* Why Upgrade — Conversion & Partnership Pitch Section */}
        <section
          id="why-upgrade"
          className="reveal"
          style={{ maxWidth: 1280, margin: "0 auto", padding: "3rem 1.15rem 1.5rem" }}
        >
          <div style={{ marginBottom: "1.4rem" }}>
            <div style={{ fontSize: "0.8rem", color: "var(--accent)", fontWeight: 700, letterSpacing: "0.06em" }}>
              ЯАГААД МАНАЙ ШИНЭ ПЛАТФОРМ ИЛҮҮ ВЭ?
            </div>
            <h2 style={{ margin: "0.3rem 0 0.45rem", fontSize: "clamp(1.5rem, 3vw, 2.2rem)" }}>
              Энгийн загвар биш — борлуулалт өсгөх люкс систем
            </h2>
            <p style={{ margin: 0, color: "var(--ink-muted)", maxWidth: 660, fontSize: "0.95rem" }}>
              Хэрэглэгчдийн 80%+ нь гар утсаар ордог тул хурд, анхны сэтгэгдэл, 1 товшилтоор захиалах
              урсгалыг Gunju-ийн брэндэд тусгайлан бүтээв.
            </p>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: "0.9rem",
            }}
          >
            {[
              {
                num: "01",
                title: "Гар утсанд төгс эффект ба хурд",
                desc: "3D хөдөлгөөнт үзүүлэн, хуруугаар гүйлгэх хямдралын тууз, шуурхай хайлт нь хэрэглэгчийг 3 секундэд татна.",
              },
              {
                num: "02",
                title: "QPay + И-Баримт автоматжуулалт",
                desc: "Төлбөр төлөгдмөгц захиалга баталгаажиж, И-Баримт болон хүргэлтийн төлөв erxes 3.0 дээр нэгдсэнээр удирдагдана.",
              },
              {
                num: "03",
                title: "11 салбар + 5 хүргэлтийн бүс",
                desc: "Улаанбаатар, Дархан, Эрдэнэт, Дорнодын салбар болон хүргэлтийн тарифыг хэрэглэгч шууд харж тооцоолно.",
              },
              {
                num: "04",
                title: "Хямдрал ба багцаар дундаж чек өсгөх",
                desc: "55 хямдралтай бараа болон шилдэг борлуулалтыг нүүрэнд онцолж, давтан худалдан авалтыг нэмэгдүүлнэ.",
              },
            ].map((item) => (
              <div
                key={item.num}
                className="product-card"
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--border-strong)",
                  borderRadius: "20px",
                  padding: "1.25rem",
                }}
              >
                <div
                  style={{
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    color: "var(--accent)",
                    marginBottom: "0.45rem",
                  }}
                >
                  ДАВУУ ТАЛ {item.num}
                </div>
                <div style={{ fontWeight: 700, fontSize: "1.02rem", marginBottom: "0.45rem" }}>
                  {item.title}
                </div>
                <p style={{ margin: 0, fontSize: "0.86rem", lineHeight: 1.55, color: "var(--ink-muted)" }}>
                  {item.desc}
                </p>
              </div>
            ))}
          </div>

          <div
            style={{
              marginTop: "1.2rem",
              background: "linear-gradient(135deg, #2b0a1c, #5c1236)",
              color: "#fff5f9",
              borderRadius: "22px",
              padding: "1.4rem 1.5rem",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "1rem",
              border: "1px solid rgba(255, 111, 163, 0.35)",
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: "1.12rem" }}>
                Энэ шинэ вэбсайтыг Gunju-д шууд нэвтрүүлэхэд бэлэн үү?
              </div>
              <div style={{ fontSize: "0.86rem", color: "#e8bfd0", marginTop: 4 }}>
                282 бүтээгдэхүүн бүрэн орсон · Домэйн, QPay, И-Баримт холбоод шууд ажиллана.
              </div>
            </div>
            <a
              href={STORE.phoneHref}
              className="btn-primary pulse-glow"
              style={{
                padding: "0.8rem 1.4rem",
                borderRadius: "999px",
                fontWeight: 700,
                fontSize: "0.9rem",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.45rem",
              }}
            >
              <Phone size={16} />
              <span>Хамтран ажиллах ({STORE.phone})</span>
            </a>
          </div>
        </section>

        {/* Categories Strip */}
        <section
          className="reveal"
          style={{ maxWidth: 1280, margin: "0 auto", padding: "3.2rem 1.25rem 1.5rem" }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
              marginBottom: "1.4rem",
              flexWrap: "wrap",
              gap: "0.75rem",
            }}
          >
            <div>
              <div style={{ fontSize: "0.82rem", color: "var(--accent)", fontWeight: 700 }}>
                АНГИЛАЛ
              </div>
              <h2 style={{ margin: "0.25rem 0 0", fontSize: "clamp(1.5rem, 2.5vw, 2.1rem)" }}>
                Өөрт тохирох арчилгаагаа сонгоорой
              </h2>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
              gap: "0.85rem",
            }}
          >
            {topCategories.map((cat) => {
              const count = catalog.products.filter((p) => p.categories.includes(cat.id)).length;
              const active = selectedCat === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCat(active ? "all" : cat.id);
                    setVisibleCount(24);
                    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="product-card"
                  style={{
                    textAlign: "left",
                    padding: "1.1rem",
                    borderRadius: "18px",
                    background: active ? "var(--accent-soft)" : "var(--surface)",
                    border: `1px solid ${active ? "var(--accent)" : "var(--border)"}`,
                    cursor: "pointer",
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: "0.95rem", marginBottom: 4 }}>
                    {cat.name}
                  </div>
                  <div style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
                    {count} бүтээгдэхүүн
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Hot Deals Section */}
        <section
          id="deals"
          className="reveal"
          style={{ maxWidth: 1280, margin: "0 auto", padding: "2.5rem 1.25rem" }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
              marginBottom: "1.4rem",
              flexWrap: "wrap",
              gap: "0.75rem",
            }}
          >
            <div>
              <div style={{ fontSize: "0.82rem", color: "var(--accent)", fontWeight: 700 }}>
                ОНЦГОЙ ХЯМДРАЛ
              </div>
              <h2 style={{ margin: "0.25rem 0 0", fontSize: "clamp(1.5rem, 2.5vw, 2.1rem)" }}>
                Хамгийн эрэлттэй хямдралтай бүтээгдэхүүнүүд
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setOnlySale(true);
                setSelectedCat("all");
                document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="btn-ghost"
              style={{
                padding: "0.55rem 1rem",
                borderRadius: "999px",
                fontSize: "0.85rem",
                fontWeight: 600,
              }}
            >
              Бүх {saleProducts.length} хямдралыг үзэх →
            </button>
          </div>

          <div className="swipe-rail">
            {saleProducts.slice(0, 8).map((p) => {
              const pct = discountPercent(p);
              return (
                <article
                  key={p.id}
                  className="product-card"
                  style={{
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                    borderRadius: "20px",
                    padding: "1rem",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.75rem",
                  }}
                >
                  <div
                    onClick={() => openModal(p)}
                    style={{
                      position: "relative",
                      aspectRatio: "1 / 1",
                      background: "var(--bg-elevated)",
                      borderRadius: "14px",
                      overflow: "hidden",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {pct && (
                      <span
                        style={{
                          position: "absolute",
                          top: 10,
                          left: 10,
                          background: "var(--accent)",
                          color: "#fff7fa",
                          padding: "0.22rem 0.6rem",
                          borderRadius: "999px",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                        }}
                      >
                        -{pct}%
                      </span>
                    )}
                    {p.images[0] && (
                      <img
                        src={p.images[0]}
                        alt={p.name}
                        loading="lazy"
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    )}
                  </div>

                  <div style={{ flex: 1 }}>
                    <h3
                      onClick={() => openModal(p)}
                      style={{
                        margin: "0 0 0.35rem",
                        fontSize: "0.95rem",
                        lineHeight: 1.35,
                        cursor: "pointer",
                      }}
                    >
                      {p.name}
                    </h3>
                    <div style={{ display: "flex", alignItems: "baseline", gap: "0.5rem" }}>
                      <span style={{ fontWeight: 700, color: "var(--accent)" }}>
                        {formatMnt(p.sale)}
                      </span>
                      <span
                        style={{
                          fontSize: "0.8rem",
                          color: "var(--ink-muted)",
                          textDecoration: "line-through",
                        }}
                      >
                        {formatMnt(p.price)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => addToCart(p)}
                    className="btn-primary"
                    style={{
                      padding: "0.6rem",
                      borderRadius: "12px",
                      fontSize: "0.84rem",
                      fontWeight: 600,
                    }}
                  >
                    Сагсанд нэмэх
                  </button>
                </article>
              );
            })}
          </div>
        </section>

        {/* Full Interactive Catalog */}
        <section
          id="catalog"
          className="reveal"
          style={{ maxWidth: 1280, margin: "0 auto", padding: "2.8rem 1.25rem" }}
        >
          <div style={{ marginBottom: "1.4rem" }}>
            <div style={{ fontSize: "0.82rem", color: "var(--accent)", fontWeight: 700 }}>
              БҮХ БҮТЭЭГДЭХҮҮН
            </div>
            <h2 style={{ margin: "0.25rem 0 0", fontSize: "clamp(1.5rem, 2.5vw, 2.1rem)" }}>
              Gunju Каталог ({filteredProducts.length})
            </h2>
          </div>

          {/* Filter bar */}
          <div
            style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "20px",
              padding: "1rem",
              marginBottom: "1.4rem",
              display: "flex",
              flexWrap: "wrap",
              gap: "0.75rem",
              alignItems: "center",
            }}
          >
            <div
              style={{
                flex: "1 1 240px",
                display: "flex",
                alignItems: "center",
                gap: "0.55rem",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
                borderRadius: "12px",
                padding: "0.55rem 0.85rem",
              }}
            >
              <Search size={16} color="var(--ink-muted)" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setVisibleCount(24);
                }}
                placeholder="Бүтээгдэхүүн хайх (жишээ: крем, маск, праймер)..."
                style={{
                  border: "none",
                  background: "transparent",
                  outline: "none",
                  width: "100%",
                  fontSize: "0.9rem",
                }}
              />
            </div>

            <select
              aria-label="Ангилал сонгох"
              value={selectedCat}
              onChange={(e) => {
                const v = e.target.value;
                setSelectedCat(v === "all" ? "all" : Number(v));
                setVisibleCount(24);
              }}
              style={{
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
                borderRadius: "12px",
                padding: "0.6rem 0.9rem",
                fontSize: "0.88rem",
              }}
            >
              <option value="all">Бүх ангилал</option>
              {topCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Эрэмбэлэх"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "featured" | "sale" | "price-asc" | "price-desc")
              }
              style={{
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
                borderRadius: "12px",
                padding: "0.6rem 0.9rem",
                fontSize: "0.88rem",
              }}
            >
              <option value="featured">Шинэ ба онцлох</option>
              <option value="sale">Хямдралын хувиар</option>
              <option value="price-asc">Үнэ: Бага → Их</option>
              <option value="price-desc">Үнэ: Их → Бага</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setOnlySale((v) => !v);
                setVisibleCount(24);
              }}
              className={onlySale ? "btn-primary" : "btn-ghost"}
              style={{
                padding: "0.6rem 1rem",
                borderRadius: "12px",
                fontSize: "0.86rem",
                fontWeight: 600,
              }}
            >
              Зөвхөн хямдралтай
            </button>
          </div>

          {/* Product Grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
              gap: "1rem",
            }}
          >
            {filteredProducts.slice(0, visibleCount).map((p) => {
              const pct = discountPercent(p);
              return (
                <article
                  key={p.id}
                  className="product-card"
                  style={{
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                    borderRadius: "18px",
                    padding: "0.9rem",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.65rem",
                  }}
                >
                  <div
                    onClick={() => openModal(p)}
                    style={{
                      position: "relative",
                      aspectRatio: "1 / 1",
                      background: "var(--bg-elevated)",
                      borderRadius: "12px",
                      overflow: "hidden",
                      cursor: "pointer",
                    }}
                  >
                    {pct && (
                      <span
                        style={{
                          position: "absolute",
                          top: 8,
                          left: 8,
                          background: "var(--accent)",
                          color: "#fff7fa",
                          padding: "0.2rem 0.55rem",
                          borderRadius: "999px",
                          fontSize: "0.72rem",
                          fontWeight: 700,
                        }}
                      >
                        -{pct}%
                      </span>
                    )}
                    {p.images[0] ? (
                      <img
                        src={p.images[0]}
                        alt={p.name}
                        loading="lazy"
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : (
                      <div
                        style={{
                          width: "100%",
                          height: "100%",
                          display: "grid",
                          placeItems: "center",
                          color: "var(--ink-muted)",
                          fontSize: "0.8rem",
                        }}
                      >
                        Зураггүй
                      </div>
                    )}
                  </div>

                  <div style={{ flex: 1 }}>
                    <h3
                      onClick={() => openModal(p)}
                      style={{
                        margin: "0 0 0.3rem",
                        fontSize: "0.92rem",
                        lineHeight: 1.35,
                        cursor: "pointer",
                      }}
                    >
                      {p.name}
                    </h3>
                    <div style={{ display: "flex", alignItems: "baseline", gap: "0.45rem" }}>
                      <span style={{ fontWeight: 700, color: "var(--accent)" }}>
                        {formatMnt(effectivePrice(p))}
                      </span>
                      {p.sale && p.price && (
                        <span
                          style={{
                            fontSize: "0.78rem",
                            color: "var(--ink-muted)",
                            textDecoration: "line-through",
                          }}
                        >
                          {formatMnt(p.price)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "0.45rem" }}>
                    <button
                      type="button"
                      onClick={() => addToCart(p)}
                      className="btn-primary"
                      style={{
                        flex: 1,
                        padding: "0.55rem",
                        borderRadius: "10px",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                      }}
                    >
                      Сагсанд
                    </button>
                    <button
                      type="button"
                      onClick={() => openModal(p)}
                      className="btn-ghost"
                      style={{
                        padding: "0.55rem 0.75rem",
                        borderRadius: "10px",
                        fontSize: "0.82rem",
                      }}
                    >
                      Үзэх
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {visibleCount < filteredProducts.length && (
            <div style={{ textAlign: "center", marginTop: "1.8rem" }}>
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + 24)}
                className="btn-ghost"
                style={{
                  padding: "0.8rem 1.8rem",
                  borderRadius: "999px",
                  fontWeight: 600,
                }}
              >
                Цааш үзэх ({filteredProducts.length - visibleCount} үлдсэн)
              </button>
            </div>
          )}
        </section>

        {/* Delivery & Payment Info */}
        <section
          id="delivery"
          className="reveal"
          style={{ maxWidth: 1280, margin: "0 auto", padding: "2.5rem 1.25rem" }}
        >
          <div
            style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "24px",
              padding: "2rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", color: "var(--accent)", fontWeight: 700, fontSize: "0.85rem" }}>
              <Truck size={18} />
              <span>ХҮРГЭЛТ БА ТӨЛБӨРИЙН НӨХЦӨЛ</span>
            </div>
            <h2 style={{ margin: "0.4rem 0 0.8rem", fontSize: "1.65rem" }}>
              24–72 цагийн хүргэлт &amp; QPay төлбөр
            </h2>
            <p style={{ color: "var(--ink-muted)", maxWidth: 720, lineHeight: 1.6 }}>
              {STORE.deliveryRule} {STORE.paymentRule}
            </p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))",
                gap: "0.85rem",
                marginTop: "1.4rem",
              }}
            >
              {STORE.deliveryZones.map((z) => (
                <div
                  key={z.id}
                  style={{
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border)",
                    borderRadius: "16px",
                    padding: "1rem",
                  }}
                >
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>{z.title}</div>
                  <div style={{ fontSize: "0.82rem", color: "var(--ink-muted)", marginBottom: 8 }}>
                    {z.area}
                  </div>
                  <div style={{ fontWeight: 700, color: "var(--accent)" }}>
                    {formatMnt(z.fee)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 11 Branches */}
        <section
          id="branches"
          className="reveal"
          style={{ maxWidth: 1280, margin: "0 auto", padding: "2.2rem 1.25rem 4rem" }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
              flexWrap: "wrap",
              gap: "1rem",
              marginBottom: "1.2rem",
            }}
          >
            <div>
              <div style={{ fontSize: "0.82rem", color: "var(--accent)", fontWeight: 700 }}>
                САЛБАР ДЭЛГҮҮРҮҮД
              </div>
              <h2 style={{ margin: "0.25rem 0 0", fontSize: "1.65rem" }}>
                Улаанбаатар ба орон нутгийн 11 салбар
              </h2>
            </div>

            <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
              {branchCities.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => setBranchCity(city)}
                  className={branchCity === city ? "btn-primary" : "btn-ghost"}
                  style={{
                    padding: "0.45rem 0.9rem",
                    borderRadius: "999px",
                    fontSize: "0.82rem",
                    fontWeight: 600,
                  }}
                >
                  {city}
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
              gap: "0.85rem",
            }}
          >
            {visibleBranches.map((b) => (
              <div
                key={b.id}
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: "16px",
                  padding: "1rem",
                  display: "flex",
                  gap: "0.7rem",
                }}
              >
                <MapPin size={18} color="var(--accent)" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: "0.92rem" }}>{b.name}</div>
                  <div style={{ fontSize: "0.82rem", color: "var(--ink-muted)", marginTop: 3 }}>
                    {b.detail}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        style={{
          borderTop: "1px solid var(--border)",
          background: "var(--bg-elevated)",
          position: "relative",
          zIndex: 1,
        }}
      >
        <div
          style={{
            maxWidth: 1280,
            margin: "0 auto",
            padding: "2.2rem 1.25rem",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "1.2rem",
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: "1.05rem" }}>{STORE.name}</div>
            <div style={{ fontSize: "0.84rem", color: "var(--ink-muted)", marginTop: 4 }}>
              Утас: <a href={STORE.phoneHref}>{STORE.phone}</a> · Имэйл: {STORE.email}
            </div>
          </div>

          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <a
              href={STORE.facebookUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-ghost"
              style={{
                padding: "0.55rem 0.95rem",
                borderRadius: "999px",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.45rem",
                fontSize: "0.85rem",
              }}
            >
              <Globe size={16} />
              <span>Facebook</span>
            </a>
            <a
              href={STORE.instagramUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-ghost"
              style={{
                padding: "0.55rem 0.95rem",
                borderRadius: "999px",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.45rem",
                fontSize: "0.85rem",
              }}
            >
              <Globe size={16} />
              <span>Instagram</span>
            </a>
            <a
              href={STORE.phoneHref}
              className="btn-ghost"
              style={{
                padding: "0.55rem 0.95rem",
                borderRadius: "999px",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.45rem",
                fontSize: "0.85rem",
              }}
            >
              <Phone size={16} />
              <span>{STORE.phone}</span>
            </a>
          </div>
        </div>
      </footer>

      {/* Product Quick-View Modal */}
      {activeProduct && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveProduct(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 60,
            background: "rgba(12, 6, 12, 0.72)",
            backdropFilter: "blur(8px)",
            display: "grid",
            placeItems: "center",
            padding: "1rem",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "var(--surface)",
              border: "1px solid var(--border-strong)",
              borderRadius: "24px",
              maxWidth: 760,
              width: "100%",
              padding: "1.5rem",
              boxShadow: "var(--shadow)",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: "1.5rem",
              position: "relative",
              maxHeight: "90vh",
              overflowY: "auto",
            }}
          >
            <button
              type="button"
              onClick={() => setActiveProduct(null)}
              aria-label="Хаах"
              className="btn-ghost"
              style={{
                position: "absolute",
                top: 14,
                right: 14,
                width: 36,
                height: 36,
                borderRadius: "999px",
                display: "grid",
                placeItems: "center",
              }}
            >
              <X size={18} />
            </button>

            <div>
              <div
                style={{
                  aspectRatio: "1 / 1",
                  background: "var(--bg-elevated)",
                  borderRadius: "16px",
                  overflow: "hidden",
                }}
              >
                {activeProduct.images[activeImgIdx] && (
                  <img
                    src={activeProduct.images[activeImgIdx]}
                    alt={activeProduct.name}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                )}
              </div>
              {activeProduct.images.length > 1 && (
                <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.65rem", overflowX: "auto" }}>
                  {activeProduct.images.map((img, i) => (
                    <button
                      key={img}
                      type="button"
                      onClick={() => setActiveImgIdx(i)}
                      style={{
                        width: 56,
                        height: 56,
                        borderRadius: "10px",
                        overflow: "hidden",
                        padding: 0,
                        border: `2px solid ${i === activeImgIdx ? "var(--accent)" : "var(--border)"}`,
                        cursor: "pointer",
                      }}
                    >
                      <img src={img} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "1rem" }}>
              <div>
                <div style={{ fontSize: "0.8rem", color: "var(--accent)", fontWeight: 700 }}>
                  {categoryName(activeProduct.categories[0]) || "Gunju Beauty"}
                </div>
                <h3 style={{ margin: "0.35rem 0 0.7rem", fontSize: "1.35rem" }}>
                  {activeProduct.name}
                </h3>
                <div style={{ display: "flex", alignItems: "baseline", gap: "0.6rem", marginBottom: "1rem" }}>
                  <span style={{ fontSize: "1.5rem", fontWeight: 700, color: "var(--accent)" }}>
                    {formatMnt(effectivePrice(activeProduct))}
                  </span>
                  {activeProduct.sale && activeProduct.price && (
                    <span
                      style={{
                        fontSize: "0.95rem",
                        color: "var(--ink-muted)",
                        textDecoration: "line-through",
                      }}
                    >
                      {formatMnt(activeProduct.price)}
                    </span>
                  )}
                </div>
                <p style={{ fontSize: "0.88rem", color: "var(--ink-muted)", lineHeight: 1.6 }}>
                  {STORE.deliveryRule}
                </p>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                <button
                  type="button"
                  onClick={() => {
                    addToCart(activeProduct);
                    setActiveProduct(null);
                  }}
                  className="btn-primary"
                  style={{
                    padding: "0.85rem",
                    borderRadius: "14px",
                    fontWeight: 600,
                  }}
                >
                  Сагсанд нэмэх
                </button>
                <a
                  href={productUrl(activeProduct)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-ghost"
                  style={{
                    padding: "0.75rem",
                    borderRadius: "14px",
                    fontWeight: 600,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "0.45rem",
                    fontSize: "0.88rem",
                  }}
                >
                  <span>Албан ёсны хуудсаар захиалах</span>
                  <ExternalLink size={15} />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cart Drawer */}
      {cartOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setCartOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 70,
            background: "rgba(12, 6, 12, 0.65)",
            backdropFilter: "blur(6px)",
            display: "flex",
            justifyContent: "flex-end",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(430px, 100vw)",
              height: "100%",
              background: "var(--surface)",
              borderLeft: "1px solid var(--border-strong)",
              display: "flex",
              flexDirection: "column",
              padding: "1.25rem",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                paddingBottom: "1rem",
                borderBottom: "1px solid var(--border)",
              }}
            >
              <div style={{ fontWeight: 700, fontSize: "1.1rem" }}>
                Миний сагс ({totalItems})
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Сагс хаах"
                className="btn-ghost"
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: "999px",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <X size={17} />
              </button>
            </div>

            <div style={{ flex: 1, overflowY: "auto", padding: "1rem 0", display: "flex", flexDirection: "column", gap: "0.85rem" }}>
              {cart.length === 0 ? (
                <div style={{ textAlign: "center", color: "var(--ink-muted)", marginTop: "3rem" }}>
                  Сагс хоосон байна. Бүтээгдэхүүн сонгоод нэмээрэй.
                </div>
              ) : (
                cart.map(({ product, qty }) => (
                  <div
                    key={product.id}
                    style={{
                      display: "flex",
                      gap: "0.75rem",
                      background: "var(--bg-elevated)",
                      border: "1px solid var(--border)",
                      borderRadius: "14px",
                      padding: "0.75rem",
                      alignItems: "center",
                    }}
                  >
                    {product.images[0] && (
                      <img
                        src={product.images[0]}
                        alt={product.name}
                        style={{ width: 56, height: 56, borderRadius: "10px", objectFit: "cover" }}
                      />
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: "0.88rem" }}>{product.name}</div>
                      <div style={{ fontSize: "0.84rem", color: "var(--accent)", fontWeight: 700 }}>
                        {formatMnt(effectivePrice(product))}
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                      <button
                        type="button"
                        onClick={() => updateQty(product.id, -1)}
                        className="btn-ghost"
                        style={{ width: 28, height: 28, borderRadius: "8px", display: "grid", placeItems: "center" }}
                      >
                        <Minus size={14} />
                      </button>
                      <span style={{ minWidth: 20, textAlign: "center", fontWeight: 600 }}>{qty}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(product.id, 1)}
                        className="btn-ghost"
                        style={{ width: 28, height: 28, borderRadius: "8px", display: "grid", placeItems: "center" }}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div style={{ borderTop: "1px solid var(--border)", paddingTop: "1rem", display: "flex", flexDirection: "column", gap: "0.7rem" }}>
                <select
                  aria-label="Хүргэлтийн бүс"
                  value={zoneId}
                  onChange={(e) => setZoneId(Number(e.target.value))}
                  style={{
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border)",
                    borderRadius: "10px",
                    padding: "0.55rem 0.75rem",
                    fontSize: "0.85rem",
                  }}
                >
                  {STORE.deliveryZones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.title} — {formatMnt(z.fee)}
                    </option>
                  ))}
                </select>

                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.88rem", color: "var(--ink-muted)" }}>
                  <span>Барааны дүн</span>
                  <span>{formatMnt(subtotal)}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.88rem", color: "var(--ink-muted)" }}>
                  <span>Хүргэлт</span>
                  <span>{deliveryFee === 0 ? "Үнэгүй" : formatMnt(deliveryFee)}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: "1.08rem" }}>
                  <span>Нийт дүн</span>
                  <span style={{ color: "var(--accent)" }}>{formatMnt(grandTotal)}</span>
                </div>

                <a
                  href={STORE.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary"
                  style={{
                    padding: "0.85rem",
                    borderRadius: "14px",
                    fontWeight: 600,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "0.5rem",
                  }}
                >
                  <span>Албан ёсны дэлгүүрт захиалах</span>
                  <ExternalLink size={16} />
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          style={{
            position: "fixed",
            bottom: 24,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 80,
            background: "var(--ink)",
            color: "var(--bg)",
            padding: "0.7rem 1.2rem",
            borderRadius: "999px",
            fontSize: "0.86rem",
            fontWeight: 600,
            display: "inline-flex",
            alignItems: "center",
            gap: "0.45rem",
            boxShadow: "var(--shadow)",
          }}
        >
          <Check size={16} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
