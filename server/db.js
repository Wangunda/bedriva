const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const { getLocationByKey } = require('./locations');

const databasePath = process.env.BEDRIVA_DB_PATH
  ? path.resolve(process.env.BEDRIVA_DB_PATH)
  : path.join(__dirname, 'data', 'bedriva.sqlite');
const dataDirectory = path.dirname(databasePath);

fs.mkdirSync(dataDirectory, { recursive: true });

const db = new sqlite3.Database(databasePath);

const defaultAdminSeed = {
  id: 'seed-admin-primary',
  fullName: process.env.BEDRIVA_ADMIN_FULL_NAME || 'Bedriva Control Desk',
  phone: process.env.BEDRIVA_ADMIN_PHONE || '+254700000999',
  email: process.env.BEDRIVA_ADMIN_EMAIL || 'admin@bedriva.co.ke',
  pin: process.env.BEDRIVA_ADMIN_PIN || '0000',
  permissions: JSON.stringify([
    'approve_drivers',
    'monitor_trips',
    'manage_users',
    'review_payments',
    'retry_alerts',
  ]),
};

function now() {
  return new Date().toISOString();
}

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onResult(error) {
      if (error) {
        reject(error);
        return;
      }

      resolve({
        lastID: this.lastID,
        changes: this.changes,
      });
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (error, row) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(row ?? null);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (error, rows) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(rows ?? []);
    });
  });
}

function exec(sql) {
  return new Promise((resolve, reject) => {
    db.exec(sql, (error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

function closeDatabase() {
  return new Promise((resolve, reject) => {
    db.close((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

async function withTransaction(work) {
  await exec('BEGIN IMMEDIATE');

  try {
    const result = await work();
    await exec('COMMIT');
    return result;
  } catch (error) {
    try {
      await exec('ROLLBACK');
    } catch (rollbackError) {
      // Keep the original failure as the primary error.
    }

    throw error;
  }
}

async function ensureColumns(tableName, columns) {
  const existingColumns = await all(`PRAGMA table_info(${tableName})`);
  const existingColumnNames = new Set(existingColumns.map((column) => column.name));

  for (const column of columns) {
    if (!existingColumnNames.has(column.name)) {
      await run(`ALTER TABLE ${tableName} ADD COLUMN ${column.name} ${column.definition}`);
    }
  }
}

async function ensureMigrationTable() {
  await exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      applied_at TEXT NOT NULL
    );
  `);
}

async function getAppliedMigrationIds() {
  const rows = await all('SELECT id FROM schema_migrations ORDER BY id ASC');
  return new Set(
    rows
      .map((row) => Number(row.id))
      .filter((migrationId) => Number.isFinite(migrationId))
  );
}

async function recordAppliedMigration(migration) {
  await run(
    `
      INSERT INTO schema_migrations (id, name, applied_at)
      VALUES (?, ?, ?)
    `,
    [migration.id, migration.name, now()]
  );
}

async function seedDrivers() {
  const timestamp = now();
  const drivers = [
    {
      id: 'seed-driver-martin',
      fullName: 'Martin Njoroge',
      idNumber: '29874411',
      drivingLicense: 'DL-KE-29874411',
      phone: '+254712345111',
      email: 'martin@bedriva.co.ke',
      profileImageUri:
        'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
      emergencyContactName: 'Grace Njoroge',
      emergencyContactPhone: '+254712990111',
      experienceYears: 8,
      feePerKm: 65,
      locationKey: 'westlands',
      pin: '1111',
    },
    {
      id: 'seed-driver-susan',
      fullName: 'Susan Wambui',
      idNumber: '31002218',
      drivingLicense: 'DL-KE-31002218',
      phone: '+254712345222',
      email: 'susan@bedriva.co.ke',
      profileImageUri:
        'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80',
      emergencyContactName: 'David Mwangi',
      emergencyContactPhone: '+254712990222',
      experienceYears: 6,
      feePerKm: 58,
      locationKey: 'upper-hill',
      pin: '2222',
    },
    {
      id: 'seed-driver-kevin',
      fullName: 'Kevin Otieno',
      idNumber: '28774051',
      drivingLicense: 'DL-KE-28774051',
      phone: '+254712345333',
      email: 'kevin@bedriva.co.ke',
      profileImageUri:
        'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=80',
      emergencyContactName: 'Achieng Otieno',
      emergencyContactPhone: '+254712990333',
      experienceYears: 10,
      feePerKm: 72,
      locationKey: 'gigiri',
      pin: '3333',
    },
  ];

  for (const driver of drivers) {
    const baseLocation = getLocationByKey(driver.locationKey);

    await run(
      `
        INSERT INTO drivers (
          id,
          full_name,
          id_number,
          driving_license,
          phone,
          email,
          profile_image_uri,
          emergency_contact_name,
          emergency_contact_phone,
          verification_status,
          verification_notes,
          verified_at,
          experience_years,
          fee_per_km,
          location_key,
          current_lat,
          current_lng,
          last_location_at,
          available,
          pin_hash,
          created_at,
          updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
      `,
      [
        driver.id,
        driver.fullName,
        driver.idNumber,
        driver.drivingLicense,
        driver.phone,
        driver.email,
        driver.profileImageUri,
        driver.emergencyContactName,
        driver.emergencyContactPhone,
        'verified',
        'Identity and license were captured during Bedriva onboarding.',
        timestamp,
        driver.experienceYears,
        driver.feePerKm,
        driver.locationKey,
        baseLocation?.coordinates.latitude ?? null,
        baseLocation?.coordinates.longitude ?? null,
        timestamp,
        bcrypt.hashSync(driver.pin, 10),
        timestamp,
        timestamp,
      ]
    );
  }
}

async function seedCustomers() {
  const timestamp = now();
  const customer = {
    id: 'seed-customer-demo',
    fullName: 'Demo Customer',
    idNumber: '30000001',
    phone: '+254700000001',
    email: 'demo@bedriva.co.ke',
    profileImageUri:
      'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=400&q=80',
    emergencyContactName: 'Bedriva Support',
    emergencyContactPhone: '+254700000999',
    pin: '1234',
    vehicle: {
      plateNumber: 'KCA 001A',
      makeModel: 'Toyota Fielder',
      color: 'Silver',
      details: 'Demo vehicle for testing the Bedriva platform.',
      imageUri:
        'https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?auto=format&fit=crop&w=400&q=80',
    },
  };

  await run(
    `
      INSERT INTO customers (
        id,
        full_name,
        id_number,
        phone,
        email,
        profile_image_uri,
        emergency_contact_name,
        emergency_contact_phone,
        pin_hash,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      customer.id,
      customer.fullName,
      customer.idNumber,
      customer.phone,
      customer.email,
      customer.profileImageUri,
      customer.emergencyContactName,
      customer.emergencyContactPhone,
      bcrypt.hashSync(customer.pin, 10),
      timestamp,
      timestamp,
    ]
  );

  await run(
    `
      INSERT INTO vehicles (
        customer_id,
        plate_number,
        make_model,
        color,
        details,
        image_uri
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `,
    [
      customer.id,
      customer.vehicle.plateNumber,
      customer.vehicle.makeModel,
      customer.vehicle.color,
      customer.vehicle.details,
      customer.vehicle.imageUri,
    ]
  );
}

async function seedAdmins() {
  const timestamp = now();

  await run(
    `
      INSERT INTO admins (
        id,
        full_name,
        phone,
        email,
        permissions_text,
        pin_hash,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      defaultAdminSeed.id,
      defaultAdminSeed.fullName,
      defaultAdminSeed.phone,
      defaultAdminSeed.email,
      defaultAdminSeed.permissions,
      bcrypt.hashSync(defaultAdminSeed.pin, 10),
      timestamp,
      timestamp,
    ]
  );
}

const migrations = [
  {
    id: 1,
    name: '001_create_base_schema',
    up: async () => {
      await exec(`
        CREATE TABLE IF NOT EXISTS customers (
          id TEXT PRIMARY KEY,
          full_name TEXT NOT NULL,
          id_number TEXT,
          phone TEXT NOT NULL UNIQUE,
          email TEXT NOT NULL UNIQUE,
          profile_image_uri TEXT,
          emergency_contact_name TEXT,
          emergency_contact_phone TEXT,
          pin_hash TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS vehicles (
          customer_id TEXT PRIMARY KEY,
          plate_number TEXT NOT NULL,
          make_model TEXT NOT NULL,
          color TEXT NOT NULL,
          details TEXT NOT NULL,
          image_uri TEXT NOT NULL,
          FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS drivers (
          id TEXT PRIMARY KEY,
          full_name TEXT NOT NULL,
          id_number TEXT NOT NULL,
          driving_license TEXT NOT NULL,
          phone TEXT NOT NULL UNIQUE,
          email TEXT UNIQUE,
          profile_image_uri TEXT NOT NULL,
          emergency_contact_name TEXT,
          emergency_contact_phone TEXT,
          verification_status TEXT NOT NULL DEFAULT 'verified',
          verification_notes TEXT,
          verified_at TEXT,
          experience_years REAL NOT NULL,
          fee_per_km REAL NOT NULL,
          location_key TEXT NOT NULL,
          current_lat REAL,
          current_lng REAL,
          current_heading REAL,
          current_speed_kph REAL,
          last_location_at TEXT,
          available INTEGER NOT NULL DEFAULT 1,
          background_location_enabled INTEGER NOT NULL DEFAULT 0,
          pin_hash TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS admins (
          id TEXT PRIMARY KEY,
          full_name TEXT NOT NULL,
          phone TEXT NOT NULL UNIQUE,
          email TEXT NOT NULL UNIQUE,
          permissions_text TEXT NOT NULL DEFAULT '[]',
          pin_hash TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS ride_requests (
          id TEXT PRIMARY KEY,
          customer_id TEXT NOT NULL,
          driver_id TEXT NOT NULL,
          pickup_key TEXT,
          destination_key TEXT,
          pickup_name TEXT,
          pickup_address TEXT,
          pickup_lat REAL,
          pickup_lng REAL,
          destination_name TEXT,
          destination_address TEXT,
          destination_lat REAL,
          destination_lng REAL,
          pickup_notes TEXT,
          destination_notes TEXT,
          status TEXT NOT NULL,
          payment_method TEXT NOT NULL,
          quoted_distance_km REAL NOT NULL,
          quoted_amount_kes REAL NOT NULL,
          estimated_duration_min REAL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          accepted_at TEXT,
          arrived_at TEXT,
          started_at TEXT,
          rejected_at TEXT,
          response_note TEXT,
          cancelled_at TEXT,
          cancelled_by TEXT,
          cancellation_reason TEXT,
          completed_at TEXT,
          FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
          FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS payments (
          id TEXT PRIMARY KEY,
          request_id TEXT NOT NULL UNIQUE,
          method TEXT NOT NULL,
          provider TEXT NOT NULL DEFAULT 'cash',
          amount_kes REAL NOT NULL,
          status TEXT NOT NULL,
          initiated_at TEXT,
          created_at TEXT NOT NULL,
          confirmed_at TEXT,
          verified_at TEXT,
          receipt_number TEXT,
          receipt_issued_at TEXT,
          verification_reference TEXT,
          external_reference TEXT,
          merchant_request_id TEXT,
          checkout_request_id TEXT,
          paid_phone TEXT,
          failure_reason TEXT,
          FOREIGN KEY (request_id) REFERENCES ride_requests(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS payouts (
          id TEXT PRIMARY KEY,
          request_id TEXT NOT NULL UNIQUE,
          payment_id TEXT NOT NULL,
          driver_id TEXT NOT NULL,
          method TEXT NOT NULL,
          status TEXT NOT NULL,
          gross_amount_kes REAL NOT NULL,
          platform_fee_kes REAL NOT NULL,
          driver_amount_kes REAL NOT NULL,
          reference TEXT NOT NULL,
          notes TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          paid_at TEXT,
          FOREIGN KEY (request_id) REFERENCES ride_requests(id) ON DELETE CASCADE,
          FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE,
          FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS ride_reviews (
          id TEXT PRIMARY KEY,
          request_id TEXT NOT NULL UNIQUE,
          customer_id TEXT NOT NULL,
          driver_id TEXT NOT NULL,
          rating REAL NOT NULL,
          review TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (request_id) REFERENCES ride_requests(id) ON DELETE CASCADE,
          FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
          FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS trip_shares (
          id TEXT PRIMARY KEY,
          request_id TEXT NOT NULL,
          customer_id TEXT NOT NULL,
          contact_name TEXT NOT NULL,
          contact_phone TEXT NOT NULL,
          contact_email TEXT,
          message TEXT,
          status TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          revoked_at TEXT,
          FOREIGN KEY (request_id) REFERENCES ride_requests(id) ON DELETE CASCADE,
          FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS support_reports (
          id TEXT PRIMARY KEY,
          request_id TEXT,
          reporter_role TEXT NOT NULL,
          reporter_id TEXT NOT NULL,
          category TEXT NOT NULL,
          severity TEXT NOT NULL,
          subject TEXT NOT NULL,
          description TEXT NOT NULL,
          status TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          resolved_at TEXT,
          FOREIGN KEY (request_id) REFERENCES ride_requests(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS alerts (
          id TEXT PRIMARY KEY,
          recipient_role TEXT NOT NULL,
          recipient_id TEXT NOT NULL,
          email TEXT NOT NULL,
          phone TEXT,
          kind TEXT NOT NULL,
          subject TEXT NOT NULL,
          body TEXT NOT NULL,
          status TEXT NOT NULL,
          email_status TEXT NOT NULL DEFAULT 'queued',
          email_sent_at TEXT,
          email_error TEXT,
          push_status TEXT NOT NULL DEFAULT 'queued',
          push_sent_at TEXT,
          push_error TEXT,
          sms_status TEXT NOT NULL DEFAULT 'queued',
          sms_sent_at TEXT,
          sms_error TEXT,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS push_tokens (
          token TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          user_role TEXT NOT NULL,
          platform TEXT NOT NULL,
          device_label TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          last_seen_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_requests_customer ON ride_requests(customer_id);
        CREATE INDEX IF NOT EXISTS idx_requests_driver ON ride_requests(driver_id);
        CREATE INDEX IF NOT EXISTS idx_payouts_driver ON payouts(driver_id, status);
        CREATE INDEX IF NOT EXISTS idx_reviews_driver ON ride_reviews(driver_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_trip_shares_request ON trip_shares(request_id, status);
        CREATE INDEX IF NOT EXISTS idx_support_reports_reporter ON support_reports(reporter_id, reporter_role);
        CREATE INDEX IF NOT EXISTS idx_alerts_recipient ON alerts(recipient_id);
        CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON push_tokens(user_id, user_role);
      `);
    },
  },
  {
    id: 2,
    name: '002_reconcile_legacy_schema',
    up: async () => {
      await ensureColumns('customers', [
        { name: 'emergency_contact_name', definition: 'TEXT' },
        { name: 'emergency_contact_phone', definition: 'TEXT' },
      ]);

      await ensureColumns('drivers', [
        { name: 'emergency_contact_name', definition: 'TEXT' },
        { name: 'emergency_contact_phone', definition: 'TEXT' },
        { name: 'verification_status', definition: "TEXT NOT NULL DEFAULT 'verified'" },
        { name: 'verification_notes', definition: 'TEXT' },
        { name: 'verified_at', definition: 'TEXT' },
        { name: 'current_lat', definition: 'REAL' },
        { name: 'current_lng', definition: 'REAL' },
        { name: 'current_heading', definition: 'REAL' },
        { name: 'current_speed_kph', definition: 'REAL' },
        { name: 'last_location_at', definition: 'TEXT' },
      ]);

      await ensureColumns('admins', [
        { name: 'permissions_text', definition: "TEXT NOT NULL DEFAULT '[]'" },
      ]);

      await ensureColumns('ride_requests', [
        { name: 'pickup_key', definition: 'TEXT' },
        { name: 'destination_key', definition: 'TEXT' },
        { name: 'pickup_name', definition: 'TEXT' },
        { name: 'pickup_address', definition: 'TEXT' },
        { name: 'pickup_lat', definition: 'REAL' },
        { name: 'pickup_lng', definition: 'REAL' },
        { name: 'destination_name', definition: 'TEXT' },
        { name: 'destination_address', definition: 'TEXT' },
        { name: 'destination_lat', definition: 'REAL' },
        { name: 'destination_lng', definition: 'REAL' },
        { name: 'pickup_notes', definition: 'TEXT' },
        { name: 'destination_notes', definition: 'TEXT' },
        { name: 'estimated_duration_min', definition: 'REAL' },
        { name: 'accepted_at', definition: 'TEXT' },
        { name: 'arrived_at', definition: 'TEXT' },
        { name: 'started_at', definition: 'TEXT' },
        { name: 'rejected_at', definition: 'TEXT' },
        { name: 'response_note', definition: 'TEXT' },
        { name: 'cancelled_at', definition: 'TEXT' },
        { name: 'cancelled_by', definition: 'TEXT' },
        { name: 'cancellation_reason', definition: 'TEXT' },
        { name: 'completed_at', definition: 'TEXT' },
      ]);

      await ensureColumns('alerts', [
        { name: 'phone', definition: 'TEXT' },
        { name: 'email_status', definition: "TEXT NOT NULL DEFAULT 'queued'" },
        { name: 'email_sent_at', definition: 'TEXT' },
        { name: 'email_error', definition: 'TEXT' },
        { name: 'push_status', definition: "TEXT NOT NULL DEFAULT 'queued'" },
        { name: 'push_sent_at', definition: 'TEXT' },
        { name: 'push_error', definition: 'TEXT' },
        { name: 'sms_status', definition: "TEXT NOT NULL DEFAULT 'queued'" },
        { name: 'sms_sent_at', definition: 'TEXT' },
        { name: 'sms_error', definition: 'TEXT' },
      ]);

      await ensureColumns('payments', [
        { name: 'provider', definition: "TEXT NOT NULL DEFAULT 'cash'" },
        { name: 'initiated_at', definition: 'TEXT' },
        { name: 'verified_at', definition: 'TEXT' },
        { name: 'receipt_number', definition: 'TEXT' },
        { name: 'receipt_issued_at', definition: 'TEXT' },
        { name: 'verification_reference', definition: 'TEXT' },
        { name: 'external_reference', definition: 'TEXT' },
        { name: 'merchant_request_id', definition: 'TEXT' },
        { name: 'checkout_request_id', definition: 'TEXT' },
        { name: 'paid_phone', definition: 'TEXT' },
        { name: 'failure_reason', definition: 'TEXT' },
      ]);

      await exec(`
        CREATE INDEX IF NOT EXISTS idx_requests_customer ON ride_requests(customer_id);
        CREATE INDEX IF NOT EXISTS idx_requests_driver ON ride_requests(driver_id);
        CREATE INDEX IF NOT EXISTS idx_payouts_driver ON payouts(driver_id, status);
        CREATE INDEX IF NOT EXISTS idx_reviews_driver ON ride_reviews(driver_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_trip_shares_request ON trip_shares(request_id, status);
        CREATE INDEX IF NOT EXISTS idx_support_reports_reporter ON support_reports(reporter_id, reporter_role);
        CREATE INDEX IF NOT EXISTS idx_alerts_recipient ON alerts(recipient_id);
        CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON push_tokens(user_id, user_role);
      `);
    },
  },
  {
    id: 3,
    name: '003_seed_and_backfill_reference_data',
    up: async () => {
      await run(
        `
          UPDATE drivers
          SET
            verification_status = COALESCE(verification_status, 'verified'),
            verified_at = COALESCE(verified_at, created_at),
            verification_notes = COALESCE(
              verification_notes,
              'Identity and license were captured during Bedriva onboarding.'
            )
        `
      );

      const driverCountRow = await get('SELECT COUNT(*) AS count FROM drivers');

      if (!driverCountRow || Number(driverCountRow.count) === 0) {
        await seedDrivers();
      }

      const adminCountRow = await get('SELECT COUNT(*) AS count FROM admins');

      if (!adminCountRow || Number(adminCountRow.count) === 0) {
        await seedAdmins();
      }

      const customerCountRow = await get('SELECT COUNT(*) AS count FROM customers');

      if (!customerCountRow || Number(customerCountRow.count) === 0) {
        await seedCustomers();
      }

      const drivers = await all(
        'SELECT id, location_key, current_lat, current_lng FROM drivers'
      );

      for (const driver of drivers) {
        if (driver.current_lat !== null && driver.current_lng !== null) {
          continue;
        }

        const baseLocation = getLocationByKey(driver.location_key);

        if (!baseLocation) {
          continue;
        }

        await run(
          `
            UPDATE drivers
            SET
              current_lat = COALESCE(current_lat, ?),
              current_lng = COALESCE(current_lng, ?),
              last_location_at = COALESCE(last_location_at, ?)
            WHERE id = ?
          `,
          [
            baseLocation.coordinates.latitude,
            baseLocation.coordinates.longitude,
            now(),
            driver.id,
          ]
        );
      }

      const requests = await all(
        `
          SELECT
            id,
            pickup_key,
            destination_key,
            pickup_name,
            pickup_address,
            pickup_lat,
            pickup_lng,
            destination_name,
            destination_address,
            destination_lat,
            destination_lng
          FROM ride_requests
        `
      );

      for (const request of requests) {
        const pickup = getLocationByKey(request.pickup_key);
        const destination = getLocationByKey(request.destination_key);

        if (pickup) {
          await run(
            `
              UPDATE ride_requests
              SET
                pickup_name = COALESCE(pickup_name, ?),
                pickup_address = COALESCE(pickup_address, ?),
                pickup_lat = COALESCE(pickup_lat, ?),
                pickup_lng = COALESCE(pickup_lng, ?)
              WHERE id = ?
            `,
            [
              pickup.name,
              pickup.address,
              pickup.coordinates.latitude,
              pickup.coordinates.longitude,
              request.id,
            ]
          );
        }

        if (destination) {
          await run(
            `
              UPDATE ride_requests
              SET
                destination_name = COALESCE(destination_name, ?),
                destination_address = COALESCE(destination_address, ?),
                destination_lat = COALESCE(destination_lat, ?),
                destination_lng = COALESCE(destination_lng, ?)
              WHERE id = ?
            `,
            [
              destination.name,
              destination.address,
              destination.coordinates.latitude,
              destination.coordinates.longitude,
              request.id,
            ]
          );
        }
      }
    },
  },
  {
    id: 4,
    name: '004_background_jobs_and_share_delivery_tracking',
    up: async () => {
      await exec(`
        CREATE TABLE IF NOT EXISTS background_jobs (
          id TEXT PRIMARY KEY,
          type TEXT NOT NULL,
          status TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          worker_token TEXT,
          attempt_count INTEGER NOT NULL DEFAULT 0,
          max_attempts INTEGER NOT NULL DEFAULT 5,
          run_after TEXT NOT NULL,
          locked_at TEXT,
          last_error TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          completed_at TEXT
        );

        CREATE INDEX IF NOT EXISTS idx_background_jobs_status_run_after
          ON background_jobs(status, run_after, created_at);

        CREATE INDEX IF NOT EXISTS idx_background_jobs_type_status
          ON background_jobs(type, status, created_at);
      `);

      await ensureColumns('trip_shares', [
        { name: 'delivery_status', definition: "TEXT NOT NULL DEFAULT 'queued'" },
        { name: 'email_status', definition: "TEXT NOT NULL DEFAULT 'queued'" },
        { name: 'email_sent_at', definition: 'TEXT' },
        { name: 'email_error', definition: 'TEXT' },
        { name: 'sms_status', definition: "TEXT NOT NULL DEFAULT 'queued'" },
        { name: 'sms_sent_at', definition: 'TEXT' },
        { name: 'sms_error', definition: 'TEXT' },
      ]);

      await run(
        `
          UPDATE trip_shares
          SET
            delivery_status = CASE
              WHEN status = 'revoked' THEN 'skipped'
              WHEN delivery_status IS NULL OR TRIM(delivery_status) = '' THEN 'queued'
              ELSE delivery_status
            END,
            email_status = CASE
              WHEN contact_email IS NOT NULL AND TRIM(contact_email) <> ''
                THEN CASE
                  WHEN email_status IS NULL OR TRIM(email_status) = '' THEN 'queued'
                  ELSE email_status
                END
              ELSE 'skipped'
            END,
            sms_status = CASE
              WHEN contact_phone IS NOT NULL AND TRIM(contact_phone) <> ''
                THEN CASE
                  WHEN sms_status IS NULL OR TRIM(sms_status) = '' THEN 'queued'
                  ELSE sms_status
                END
              ELSE 'skipped'
            END
        `
      );
    },
  },
  {
    id: 5,
    name: '005_driver_background_location_preference',
    up: async () => {
      await ensureColumns('drivers', [
        { name: 'background_location_enabled', definition: 'INTEGER NOT NULL DEFAULT 0' },
      ]);

      await run(
        `
          UPDATE drivers
          SET background_location_enabled = COALESCE(background_location_enabled, 0)
        `
      );
    },
  },
];

async function applyPendingMigrations() {
  const appliedMigrationIds = await getAppliedMigrationIds();

  for (const migration of migrations) {
    if (appliedMigrationIds.has(migration.id)) {
      continue;
    }

    await withTransaction(async () => {
      await migration.up();
      await recordAppliedMigration(migration);
    });

    appliedMigrationIds.add(migration.id);
  }
}

async function initializeDatabase() {
  await exec('PRAGMA foreign_keys = ON;');
  await ensureMigrationTable();
  await applyPendingMigrations();
  await exec('PRAGMA foreign_keys = ON;');
}

module.exports = {
  all,
  closeDatabase,
  databasePath,
  exec,
  get,
  initializeDatabase,
  now,
  run,
};
