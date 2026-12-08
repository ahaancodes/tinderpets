-- Realistic sample data for PawMatch
INSERT INTO shelters (name, owner_type, contact_name, email, phone, city, address) VALUES
('Happy Tails Rescue','Shelter','Meera Kapoor','happytails@example.org','9810011001','Delhi','12 Lodhi Road'),
('Paws & Claws Sanctuary','Shelter','Rohit Sharma','pawsclaws@example.org','9810011002','Mumbai','45 Bandra West'),
('Second Chance Animal Home','Shelter','Anita Desai','secondchance@example.org','9810011003','Bengaluru','8 Indiranagar'),
('Himalayan Strays Trust','Shelter','Tenzin Dorje','himstrays@example.org','9810011004','Shimla','3 Mall Road'),
('Karan Malhotra','Individual Owner','Karan Malhotra','karan.m@example.com','9810011005','Delhi','B-21 Saket'),
('Sunita Rao','Individual Owner','Sunita Rao','sunita.rao@example.com','9810011006','Pune','Flat 4, Kothrud');

INSERT INTO breeds (category, breed_name, size, energy_level, temperament, avg_lifespan_years) VALUES
('Dog','Labrador Retriever','Large','High','Friendly, outgoing, loyal',12),
('Dog','Indian Pariah','Medium','Medium','Alert, intelligent, hardy',14),
('Dog','Beagle','Small','High','Curious, merry, social',13),
('Dog','German Shepherd','Large','High','Confident, courageous, smart',11),
('Dog','Pug','Small','Low','Charming, mischievous, loving',13),
('Dog','Golden Retriever','Large','Medium','Gentle, intelligent, devoted',11),
('Cat','Persian','Medium','Low','Quiet, sweet, gentle',15),
('Cat','Indian Domestic Shorthair','Small','Medium','Adaptable, independent, playful',14),
('Cat','Siamese','Small','High','Vocal, social, affectionate',15),
('Cat','Maine Coon','Large','Medium','Gentle giant, sociable',13),
('Rabbit','Holland Lop','Small','Medium','Docile, playful',9),
('Bird','Budgerigar','Small','High','Cheerful, social, chatty',8);

INSERT INTO users (full_name, email, phone, city, housing_type, has_garden, preferred_category, preferred_size) VALUES
('Aarav Mehta','aarav.mehta@example.com','9900000001','Delhi','House',TRUE,'Dog','Large'),
('Priya Nair','priya.nair@example.com','9900000002','Mumbai','Apartment',FALSE,'Cat','Small'),
('Rahul Verma','rahul.verma@example.com','9900000003','Bengaluru','Apartment',FALSE,'Dog','Small'),
('Sneha Iyer','sneha.iyer@example.com','9900000004','Pune','House',TRUE,'Dog','Medium'),
('Vikram Singh','vikram.singh@example.com','9900000005','Shimla','House',TRUE,'Dog','Large'),
('Ananya Das','ananya.das@example.com','9900000006','Delhi','Apartment',FALSE,'Cat','Medium'),
('Karthik Reddy','karthik.reddy@example.com','9900000007','Bengaluru','House',TRUE,'Rabbit','Small'),
('Ishita Gupta','ishita.gupta@example.com','9900000008','Mumbai','Apartment',FALSE,'Cat','Small'),
('Arjun Patel','arjun.patel@example.com','9900000009','Delhi','Farm',TRUE,'Dog','Large'),
('Neha Joshi','neha.joshi@example.com','9900000010','Pune','Apartment',FALSE,'Bird','Small'),
('Rohan Khanna','rohan.khanna@example.com','9900000011','Delhi','House',FALSE,'Dog','Medium'),
('Divya Menon','divya.menon@example.com','9900000012','Bengaluru','Apartment',FALSE,'Cat','Small');

INSERT INTO pets (name, breed_id, shelter_id, gender, age_months, color, description, vaccinated, neutered, adoption_fee, status, listed_on) VALUES
('Bruno',1,1,'Male',24,'Golden','Playful lab who loves fetch and swimming. Great with kids.',TRUE,TRUE,3000,'Available','2026-09-10'),
('Luna',2,1,'Female',18,'Brown','Gentle desi pup rescued from a highway. Very smart and house-trained.',TRUE,TRUE,500,'Pending','2026-09-15'),
('Cooper',3,2,'Male',10,'Tricolor','Energetic beagle puppy with a great nose. Needs daily walks.',TRUE,FALSE,2500,'Available','2026-10-01'),
('Rocky',4,2,'Male',36,'Black & Tan','Well-trained shepherd, needs an experienced owner with space.',TRUE,TRUE,4000,'Pending','2026-08-20'),
('Mochi',5,3,'Female',14,'Fawn','Snorty, cuddly pug. Perfect apartment companion.',TRUE,TRUE,3500,'Available','2026-10-12'),
('Daisy',6,3,'Female',30,'Cream','Calm golden who adores children and other pets.',TRUE,TRUE,3500,'Adopted','2026-07-05'),
('Simba',2,4,'Male',8,'Tan','Mountain-born pup, fluffy coat suited for cold weather.',TRUE,FALSE,0,'Available','2026-11-01'),
('Zara',2,4,'Female',48,'Black','Calm adult, great guard dog for a house with a garden.',TRUE,TRUE,0,'Available','2026-10-20'),
('Whiskers',7,1,'Male',40,'White','Regal Persian. Needs regular grooming.',TRUE,TRUE,2000,'Available','2026-09-28'),
('Misty',8,2,'Female',12,'Grey Tabby','Playful tabby, litter-trained, gets along with other cats.',TRUE,TRUE,300,'Available','2026-10-05'),
('Pixel',9,3,'Male',9,'Seal Point','Talkative Siamese who follows you everywhere.',TRUE,FALSE,1500,'Available','2026-11-08'),
('Thor',10,5,'Male',28,'Brown Tabby','Gentle giant, loves lap time despite his size.',TRUE,TRUE,5000,'Available','2026-10-30'),
('Cleo',8,6,'Female',20,'Orange','Friendly orange cat, an indoor lover.',TRUE,TRUE,0,'Adopted','2026-06-15'),
('Biscuit',11,6,'Female',6,'Brown & White','Soft, docile lop-eared bunny.',FALSE,FALSE,800,'Available','2026-11-15'),
('Kiwi',12,5,'Male',5,'Green','Chatty budgie, already learning to whistle.',FALSE,FALSE,400,'Available','2026-11-18'),
('Max',1,1,'Male',60,'Black','Senior lab, mellow and affectionate. Looking for a quiet home.',TRUE,TRUE,1000,'Available','2026-09-02'),
('Coco',3,2,'Female',22,'Lemon','Beagle who loves snuggles and snacks.',TRUE,TRUE,2500,'Under Care','2026-10-18'),
('Shadow',8,3,'Male',16,'Black','Shy but sweet; blossoms with patient owners.',TRUE,TRUE,200,'Available','2026-11-02'),
('Bella',6,5,'Female',15,'Golden','Young golden full of energy, needs training.',TRUE,FALSE,3500,'Available','2026-11-10'),
('Oreo',11,6,'Male',9,'Black & White','Playful lop who loves hay and carrots.',TRUE,FALSE,900,'Available','2026-10-25');

INSERT INTO medical_records (pet_id, record_date, record_type, description, vet_name, cost) VALUES
(1,'2026-09-12','Vaccination','Rabies and DHPP booster','Dr. Anil Bhatia',900),
(1,'2026-09-12','Surgery','Neutering procedure','Dr. Anil Bhatia',4500),
(2,'2026-09-18','Checkup','General health checkup, healthy','Dr. Seema Rao',400),
(2,'2026-09-18','Deworming','Routine deworming','Dr. Seema Rao',150),
(3,'2026-10-03','Vaccination','Puppy first-round vaccines','Dr. Imran Qureshi',1100),
(4,'2026-08-25','Treatment','Treated for ear infection','Dr. Imran Qureshi',700),
(5,'2026-10-14','Checkup','Breathing assessment, normal for breed','Dr. Latha Menon',500),
(6,'2026-07-10','Vaccination','Annual vaccines','Dr. Latha Menon',1000),
(7,'2026-11-03','Vaccination','Puppy vaccines','Dr. Pema Lhamo',800),
(8,'2026-10-22','Checkup','Dental check, healthy','Dr. Pema Lhamo',300),
(9,'2026-09-30','Treatment','Hairball treatment and grooming','Dr. Anil Bhatia',600),
(10,'2026-10-07','Vaccination','FVRCP vaccine','Dr. Imran Qureshi',650),
(12,'2026-11-01','Checkup','Joint check, healthy','Dr. Seema Rao',500),
(14,'2026-11-16','Checkup','Dental and weight check','Dr. Seema Rao',350),
(16,'2026-09-05','Treatment','Arthritis management plan started','Dr. Anil Bhatia',1200),
(17,'2026-10-19','Surgery','Spay surgery, recovering','Dr. Imran Qureshi',4000),
(17,'2026-10-26','Checkup','Post-surgery follow up','Dr. Imran Qureshi',300),
(19,'2026-11-11','Vaccination','Puppy vaccines','Dr. Seema Rao',900),
(13,'2026-06-20','Vaccination','FVRCP vaccine','Dr. Latha Menon',650),
(11,'2026-11-09','Deworming','Routine deworming','Dr. Latha Menon',200);

INSERT INTO likes (user_id, pet_id, liked_at) VALUES
(1,1,'2026-11-01 10:00:00'),(1,4,'2026-11-02 11:00:00'),(1,16,'2026-11-05 09:00:00'),
(2,10,'2026-11-03 12:00:00'),(2,9,'2026-11-04 08:30:00'),(2,18,'2026-11-06 20:15:00'),
(3,3,'2026-11-02 18:00:00'),(3,5,'2026-11-03 19:00:00'),
(4,2,'2026-11-04 10:10:00'),(4,6,'2026-07-12 10:00:00'),(4,19,'2026-11-12 14:00:00'),
(5,7,'2026-11-02 16:00:00'),(5,8,'2026-11-05 13:00:00'),
(6,12,'2026-11-07 09:00:00'),(6,9,'2026-11-08 21:00:00'),(6,13,'2026-06-20 10:00:00'),
(7,14,'2026-11-16 17:00:00'),(7,20,'2026-11-16 17:30:00'),
(8,10,'2026-11-09 10:00:00'),(8,11,'2026-11-10 11:00:00'),
(9,1,'2026-11-03 15:00:00'),(9,4,'2026-08-25 12:00:00'),(9,19,'2026-11-13 09:00:00'),
(10,15,'2026-11-19 10:00:00'),
(11,2,'2026-11-05 10:00:00'),(11,16,'2026-11-06 10:00:00'),
(12,10,'2026-11-04 09:00:00'),(12,18,'2026-11-07 09:00:00');

-- like_id follows insertion order above
INSERT INTO matches (like_id, interest_message, shelter_reply, status, created_at, responded_at) VALUES
(1,'Bruno looks perfect for our garden. Can we visit this weekend?','Yes, please come on Saturday!','Matched','2026-11-01 10:30:00','2026-11-01 15:00:00'),
(2,'Interested in Rocky, I have experience with shepherds.','Happy to arrange a meeting.','Matched','2026-11-02 11:30:00','2026-11-03 09:00:00'),
(4,'Misty seems like a great fit for my apartment.','Welcome! She is a sweet cat.','Matched','2026-11-03 12:30:00','2026-11-04 10:00:00'),
(7,'Cooper looks adorable! Is he good in apartments?','He needs daily walks, but yes.','Matched','2026-11-02 18:30:00','2026-11-03 11:00:00'),
(9,'Luna is the one for us.','Great, let us proceed.','Matched','2026-11-04 10:30:00','2026-11-05 10:00:00'),
(10,'Daisy was my family dog candidate.','Congratulations!','Matched','2026-07-12 10:30:00','2026-07-13 10:00:00'),
(12,'Simba would love the Shimla weather.','Absolutely.','Matched','2026-11-02 16:30:00','2026-11-03 12:00:00'),
(14,'Thor is gorgeous, can I meet him?','Please come by this weekend.','Matched','2026-11-07 09:30:00','2026-11-08 10:00:00'),
(16,'Cleo seems lovely.','Yes, she is a darling.','Matched','2026-06-20 10:30:00','2026-06-21 10:00:00'),
(17,'Is Biscuit good with a garden?','Yes, hutch outdoors in the day.','Matched','2026-11-16 17:30:00','2026-11-17 10:00:00'),
(19,'Interested in Misty too.','Another interest in Misty, we will consider.','Pending','2026-11-09 10:30:00',NULL),
(20,'Would like to meet Pixel.','Pixel needs a calm environment.','Declined','2026-11-10 11:30:00','2026-11-11 10:00:00'),
(21,'Bruno is also a favourite of mine.','Please wait for our review.','Pending','2026-11-03 15:30:00',NULL),
(22,'Rocky is just what the farm needs.','We have another interested adopter.','Declined','2026-08-25 12:30:00','2026-08-26 10:00:00'),
(24,'Kiwi would be lovely company.','Thank you for your interest.','Pending','2026-11-19 10:30:00',NULL);

INSERT INTO adoption_applications (match_id, reason, submitted_at, status, reviewed_at, reviewer_notes) VALUES
(1,'We have a big garden, two kids, and have owned labs before.','2026-11-02 09:00:00','Under Review',NULL,'Home visit scheduled'),
(2,'Experienced with large breeds, 5 acres of land.','2026-11-04 09:00:00','Approved','2026-11-10 10:00:00','Home check passed'),
(3,'Our apartment is cat-friendly with balcony netting.','2026-11-05 09:00:00','Submitted',NULL,NULL),
(5,'Rescue dog lover, flexible work-from-home schedule.','2026-11-06 09:00:00','Approved','2026-11-12 11:00:00','References verified'),
(6,'We want a gentle companion for our children.','2026-07-14 09:00:00','Approved','2026-07-20 10:00:00','Great home'),
(7,'My house in Shimla is perfect for a mountain dog.','2026-11-04 09:00:00','Rejected','2026-11-12 10:00:00','Pup too young to travel until vaccinated'),
(9,'Cat lover, home all day.','2026-06-22 09:00:00','Approved','2026-06-28 10:00:00','Good fit'),
(4,'I have a flexible work schedule and plenty of walking trails nearby.','2026-11-05 11:00:00','Under Review',NULL,'Awaiting reference check');

INSERT INTO adoptions (application_id, adoption_date, fee_paid, followup_date) VALUES
(5,'2026-07-22',3500,'2026-08-22'),
(7,'2026-06-30',0,'2026-07-30');

INSERT INTO reviews (adoption_id, rating, comment, created_at) VALUES
(1,5,'Daisy is the best addition to our family. The process was smooth.','2026-08-30 10:00:00'),
(2,4,'Cleo settled in quickly. Wish the paperwork was faster.','2026-07-20 10:00:00');
