import React from "react";

function App() {

    return (

        <div className="app">

            <header className="header">

                <div className="logo">

                    <span className="logo-icon">
                        ✦
                    </span>

                    <h2>
                        E-Commerce Pro
                    </h2>

                </div>

                <nav className="navigation">

                    <a href="#home">
                        الرئيسية
                    </a>

                    <a href="#products">
                        المنتجات
                    </a>

                    <a href="#about">
                        من نحن
                    </a>

                </nav>

                <button className="cart-button">

                    🛒

                    <span>
                        السلة
                    </span>

                </button>

            </header>

            <main>

                <section
                    className="hero"
                    id="home"
                >

                    <span className="hero-label">
                        مرحباً بك في متجرنا
                    </span>

                    <h1>

                        اكتشف تجربة تسوق
                        <br />

                        <span>
                            مختلفة تماماً
                        </span>

                    </h1>

                    <p>
                        منتجات مميزة وتجربة شراء
                        سهلة وآمنة في مكان واحد.
                    </p>

                    <a
                        href="#products"
                        className="shop-button"
                    >
                        اكتشف المنتجات ←
                    </a>

                </section>

                <section
                    className="products"
                    id="products"
                >

                    <h2>
                        منتجاتنا
                    </h2>

                    <p>
                        سيتم عرض المنتجات هنا
                        بعد إنشاء نظام المنتجات.
                    </p>

                </section>

            </main>

            <footer id="about">

                <p>
                    © 2026 E-Commerce Pro
                    جميع الحقوق محفوظة.
                </p>

            </footer>

        </div>

    );

}

export default App;
