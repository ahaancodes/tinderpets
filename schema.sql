-- PawMatch: Tinder for Pets (DBMS Project 11, Group 11)
-- 10 tables, 3NF. Works on MySQL 8+.
DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS adoptions;
DROP TABLE IF EXISTS adoption_applications;
DROP TABLE IF EXISTS matches;
DROP TABLE IF EXISTS likes;
DROP TABLE IF EXISTS medical_records;
DROP TABLE IF EXISTS pets;
DROP TABLE IF EXISTS breeds;
DROP TABLE IF EXISTS shelters;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  user_id        INT AUTO_INCREMENT PRIMARY KEY,
  full_name      VARCHAR(100) NOT NULL,
  email          VARCHAR(120) NOT NULL UNIQUE,
  phone          VARCHAR(20),
  city           VARCHAR(60) NOT NULL,
  housing_type   ENUM('Apartment','House','Farm') NOT NULL DEFAULT 'Apartment',
  has_garden     BOOLEAN NOT NULL DEFAULT FALSE,
  preferred_category ENUM('Dog','Cat','Rabbit','Bird','Other') NULL,
  preferred_size ENUM('Small','Medium','Large') NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE shelters (
  shelter_id   INT AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(120) NOT NULL,
  owner_type   ENUM('Shelter','Individual Owner') NOT NULL DEFAULT 'Shelter',
  contact_name VARCHAR(100) NOT NULL,
  email        VARCHAR(120) NOT NULL UNIQUE,
  phone        VARCHAR(20),
  city         VARCHAR(60) NOT NULL,
  address      VARCHAR(200)
);

CREATE TABLE breeds (
  breed_id     INT AUTO_INCREMENT PRIMARY KEY,
  category     ENUM('Dog','Cat','Rabbit','Bird','Other') NOT NULL,
  breed_name   VARCHAR(80) NOT NULL,
  size         ENUM('Small','Medium','Large') NOT NULL,
  energy_level ENUM('Low','Medium','High') NOT NULL,
  temperament  VARCHAR(150),
  avg_lifespan_years TINYINT UNSIGNED,
  UNIQUE KEY uq_breed (category, breed_name)
);

CREATE TABLE pets (
  pet_id       INT AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(60) NOT NULL,
  breed_id     INT NOT NULL,
  shelter_id   INT NOT NULL,
  gender       ENUM('Male','Female') NOT NULL,
  age_months   SMALLINT UNSIGNED NOT NULL,
  color        VARCHAR(40),
  description  TEXT,
  vaccinated   BOOLEAN NOT NULL DEFAULT FALSE,
  neutered     BOOLEAN NOT NULL DEFAULT FALSE,
  adoption_fee DECIMAL(8,2) NOT NULL DEFAULT 0 CHECK (adoption_fee >= 0),
  status       ENUM('Available','Pending','Adopted','Under Care') NOT NULL DEFAULT 'Available',
  listed_on    DATE NOT NULL DEFAULT (CURRENT_DATE),
  CONSTRAINT fk_pet_breed   FOREIGN KEY (breed_id)   REFERENCES breeds(breed_id),
  CONSTRAINT fk_pet_shelter FOREIGN KEY (shelter_id) REFERENCES shelters(shelter_id) ON DELETE CASCADE,
  INDEX idx_pet_status (status)
);

CREATE TABLE medical_records (
  record_id    INT AUTO_INCREMENT PRIMARY KEY,
  pet_id       INT NOT NULL,
  record_date  DATE NOT NULL,
  record_type  ENUM('Vaccination','Checkup','Surgery','Treatment','Deworming') NOT NULL,
  description  VARCHAR(255) NOT NULL,
  vet_name     VARCHAR(100),
  cost         DECIMAL(8,2) NOT NULL DEFAULT 0,
  CONSTRAINT fk_med_pet FOREIGN KEY (pet_id) REFERENCES pets(pet_id) ON DELETE CASCADE
);

-- A "like" is the swipe-right. One like per user per pet.
CREATE TABLE likes (
  like_id   INT AUTO_INCREMENT PRIMARY KEY,
  user_id   INT NOT NULL,
  pet_id    INT NOT NULL,
  liked_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_like_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_like_pet  FOREIGN KEY (pet_id)  REFERENCES pets(pet_id)  ON DELETE CASCADE,
  UNIQUE KEY uq_like (user_id, pet_id)
);

-- Expression of interest + shelter reply. Status 'Matched' = shelter accepted the interest.
CREATE TABLE matches (
  match_id         INT AUTO_INCREMENT PRIMARY KEY,
  like_id          INT NOT NULL UNIQUE,
  interest_message VARCHAR(500),
  shelter_reply    VARCHAR(500),
  status           ENUM('Pending','Matched','Declined') NOT NULL DEFAULT 'Pending',
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  responded_at     TIMESTAMP NULL,
  CONSTRAINT fk_match_like FOREIGN KEY (like_id) REFERENCES likes(like_id) ON DELETE CASCADE
);

CREATE TABLE adoption_applications (
  application_id INT AUTO_INCREMENT PRIMARY KEY,
  match_id       INT NOT NULL UNIQUE,
  reason         VARCHAR(500) NOT NULL,
  submitted_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status         ENUM('Submitted','Under Review','Approved','Rejected','Withdrawn') NOT NULL DEFAULT 'Submitted',
  reviewed_at    TIMESTAMP NULL,
  reviewer_notes VARCHAR(500),
  CONSTRAINT fk_app_match FOREIGN KEY (match_id) REFERENCES matches(match_id) ON DELETE CASCADE
);

CREATE TABLE adoptions (
  adoption_id    INT AUTO_INCREMENT PRIMARY KEY,
  application_id INT NOT NULL UNIQUE,
  adoption_date  DATE NOT NULL,
  fee_paid       DECIMAL(8,2) NOT NULL DEFAULT 0 CHECK (fee_paid >= 0),
  followup_date  DATE NULL,
  CONSTRAINT fk_adopt_app FOREIGN KEY (application_id) REFERENCES adoption_applications(application_id)
);

CREATE TABLE reviews (
  review_id   INT AUTO_INCREMENT PRIMARY KEY,
  adoption_id INT NOT NULL UNIQUE,
  rating      TINYINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment     VARCHAR(500),
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_review_adopt FOREIGN KEY (adoption_id) REFERENCES adoptions(adoption_id) ON DELETE CASCADE
);
