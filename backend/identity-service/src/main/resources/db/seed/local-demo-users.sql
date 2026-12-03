INSERT INTO user_accounts (id, email, password_hash, status, created_at)
VALUES
    ('10000000-0000-4000-8000-000000000001', 'maya.rivera@pairly.example', '$2a$12$cXtjuL1rDRJTLzeVCIrYwuFlhjZ1HmMgNIVP7Pv/bxqACh2AKVDzq', 'ACTIVE', CURRENT_TIMESTAMP),
    ('10000000-0000-4000-8000-000000000002', 'ethan.brooks@pairly.example', '$2a$12$cXtjuL1rDRJTLzeVCIrYwuFlhjZ1HmMgNIVP7Pv/bxqACh2AKVDzq', 'ACTIVE', CURRENT_TIMESTAMP),
    ('10000000-0000-4000-8000-000000000003', 'jordan.lee@pairly.example', '$2a$12$cXtjuL1rDRJTLzeVCIrYwuFlhjZ1HmMgNIVP7Pv/bxqACh2AKVDzq', 'ACTIVE', CURRENT_TIMESTAMP),
    ('10000000-0000-4000-8000-000000000004', 'avery.patel@pairly.example', '$2a$12$cXtjuL1rDRJTLzeVCIrYwuFlhjZ1HmMgNIVP7Pv/bxqACh2AKVDzq', 'ACTIVE', CURRENT_TIMESTAMP),
    ('10000000-0000-4000-8000-000000000005', 'sam.morgan@pairly.example', '$2a$12$cXtjuL1rDRJTLzeVCIrYwuFlhjZ1HmMgNIVP7Pv/bxqACh2AKVDzq', 'ACTIVE', CURRENT_TIMESTAMP),
    ('10000000-0000-4000-8000-000000000006', 'noah.kim@pairly.example', '$2a$12$cXtjuL1rDRJTLzeVCIrYwuFlhjZ1HmMgNIVP7Pv/bxqACh2AKVDzq', 'ACTIVE', CURRENT_TIMESTAMP)
ON CONFLICT (email) DO NOTHING;

INSERT INTO user_profiles (user_id, display_name, birth_date, bio, gender, interested_in, created_at, updated_at)
VALUES
    ('10000000-0000-4000-8000-000000000001', 'Maya Rivera', '1995-04-12', 'Weekend hikes, street food, and finding the best little bookstores.', 'WOMAN', 'MAN', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('10000000-0000-4000-8000-000000000002', 'Ethan Brooks', '1992-09-03', 'Home cook, amateur gardener, and always up for live music.', 'MAN', 'WOMAN', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('10000000-0000-4000-8000-000000000003', 'Jordan Lee', '1998-01-21', 'Curious by nature. Usually planning a trip or trying a new recipe.', 'NON_BINARY', 'ALL', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('10000000-0000-4000-8000-000000000004', 'Avery Patel', '1994-06-17', 'Design, long walks, and conversations that go past midnight.', 'GENDERQUEER', 'ALL', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('10000000-0000-4000-8000-000000000005', 'Sam Morgan', '1997-11-08', 'Coffee enthusiast, maker of playlists, and friend to every dog.', 'AGENDER', 'ALL', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('10000000-0000-4000-8000-000000000006', 'Noah Kim', '1993-02-26', 'Climbing gyms, bad puns, and excellent dumplings.', 'MAN', 'ALL', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT (user_id) DO NOTHING;
