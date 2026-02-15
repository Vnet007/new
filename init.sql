-- Run this in your MySQL server to create the database and tables.
CREATE DATABASE IF NOT EXISTS cafe_pos CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE cafe_pos;

-- users (managers and cashiers)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  username VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('Manager','Cashier') NOT NULL DEFAULT 'Cashier',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- categories
CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE
);

-- products/menu items
CREATE TABLE IF NOT EXISTS products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  category_id INT DEFAULT NULL,
  image_path VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);

-- orders
CREATE TABLE IF NOT EXISTS orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  total DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- order items
CREATE TABLE IF NOT EXISTS order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity INT NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id)
);

-- Insert a default category and a default manager user (change password after first login)
INSERT IGNORE INTO categories (name) VALUES ('All'), ('Coffee'), ('Tea'), ('Pastries'), ('Beverage');

-- Default manager: email: manager@cafe.test, username: manager, password: password123
INSERT IGNORE INTO users (email, username, password_hash, role)
VALUES ('manager@cafe.test', 'manager', CONCAT('$2y$10$', SHA2(UUID(),256)), 'Manager')
ON DUPLICATE KEY UPDATE email = email; -- placeholder; you should create a manager by registering or update hash manually

-- NOTE: The password_hash above is a placeholder that won't work. After creating DB you can create a real manager via signup or run:
-- UPDATE users SET password_hash = '<PHP-generated-hash>' WHERE username='manager';