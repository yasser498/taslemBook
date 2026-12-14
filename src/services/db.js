import Dexie from 'dexie';

export const db = new Dexie('TaslimBookDB');

// Define database schema
db.version(1).stores({
  academicYears: '++id, name, is_active',
  students: 'record_id, academic_year_id, name, grade, class_name, barcode_printed', // record_id is primary key
  booksInventory: '++id, academic_year_id, grade, cartons, copies_per_carton, extra_copies',
  distributions: '++id, student_id, academic_year_id, timestamp, status',
  auditLog: '++id, user, action, student_id, timestamp'
});

db.version(2).stores({
  academicYears: '++id, name, is_active',
  students: 'record_id, academic_year_id, name, grade, class_name, barcode_printed',
  booksInventory: '++id, academic_year_id, grade, cartons, copies_per_carton, extra_copies',
  distributions: '++id, student_id, academic_year_id, timestamp, status',
  auditLog: '++id, user, action, student_id, timestamp',
  appSettings: 'key, value' // new table for settings
});

db.version(3).stores({
  academicYears: '++id, name, is_active',
  students: 'record_id, academic_year_id, name, grade, class_name, barcode_printed',
  booksInventory: '++id, academic_year_id, grade, cartons, copies_per_carton, extra_copies',
  distributions: '++id, student_id, academic_year_id, timestamp, status', // will also hold signature and missing_books
  auditLog: '++id, user, action, student_id, timestamp',
  appSettings: 'key, value'
});

// Helper functions to mimic SQLite-like functionality
export const dbService = {
  // Academic Years
  getActiveYear: async () => {
    return await db.academicYears.where('is_active').equals(1).first();
  },
  
  getAllYears: async () => {
    return await db.academicYears.toArray();
  },

  setActiveYear: async (yearId) => {
    await db.transaction('rw', db.academicYears, async () => {
      await db.academicYears.toCollection().modify({ is_active: 0 });
      await db.academicYears.update(yearId, { is_active: 1 });
    });
  },

  // App Settings
  getSetting: async (key) => {
    const record = await db.appSettings.get(key);
    return record ? record.value : '';
  },

  setSetting: async (key, value) => {
    await db.appSettings.put({ key, value });
  },

  // Export & Import Database
  exportDatabase: async () => {
    const data = {
      academicYears: await db.academicYears.toArray(),
      students: await db.students.toArray(),
      booksInventory: await db.booksInventory.toArray(),
      distributions: await db.distributions.toArray(),
      auditLog: await db.auditLog.toArray(),
      appSettings: await db.appSettings.toArray()
    };
    return JSON.stringify(data);
  },

  importDatabase: async (jsonString) => {
    const data = JSON.parse(jsonString);
    await db.transaction('rw', db.academicYears, db.students, db.booksInventory, db.distributions, db.auditLog, db.appSettings, async () => {
      await db.academicYears.clear();
      await db.students.clear();
      await db.booksInventory.clear();
      await db.distributions.clear();
      await db.auditLog.clear();
      await db.appSettings.clear();

      if (data.academicYears) await db.academicYears.bulkAdd(data.academicYears);
      if (data.students) await db.students.bulkAdd(data.students);
      if (data.booksInventory) await db.booksInventory.bulkAdd(data.booksInventory);
      if (data.distributions) await db.distributions.bulkAdd(data.distributions);
      if (data.auditLog) await db.auditLog.bulkAdd(data.auditLog);
      if (data.appSettings) await db.appSettings.bulkAdd(data.appSettings);
    });
  }
};
