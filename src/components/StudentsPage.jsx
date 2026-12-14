import React, { useState, useEffect } from 'react';
import { db, dbService } from '../services/db';
import * as XLSX from 'xlsx';
import { Upload, Plus, Trash2, Search, FileDown } from 'lucide-react';

export default function StudentsPage() {
  const [students, setStudents] = useState([]);
  const [activeYear, setActiveYear] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadStudents();
  }, []);

  const loadStudents = async () => {
    const year = await dbService.getActiveYear();
    setActiveYear(year);
    if (year) {
      const studs = await db.students.where('academic_year_id').equals(year.id).toArray();
      setStudents(studs);
    }
  };

  const extractGrade = (gradeStr) => {
    if (!gradeStr) return "غير محدد";
    const str = String(gradeStr).trim();
    if (str.startsWith("07") || str.startsWith("7")) return "الأول متوسط";
    if (str.startsWith("08") || str.startsWith("8")) return "الثاني متوسط";
    if (str.startsWith("09") || str.startsWith("9")) return "الثالث متوسط";
    return str;
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || !activeYear) return;
    setLoading(true);
    
    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      
      // Find sheet with student data (longest or first with data)
      let targetSheetName = workbook.SheetNames[0];
      let maxRows = 0;
      
      for (const name of workbook.SheetNames) {
         const sheet = workbook.Sheets[name];
         const json = XLSX.utils.sheet_to_json(sheet, { header: 1 });
         if (json.length > maxRows) {
            maxRows = json.length;
            targetSheetName = name;
         }
      }

      const worksheet = workbook.Sheets[targetSheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
      
      // Smart Column Detection
      let headerRowIdx = -1;
      let colMap = { name: -1, id: -1, grade: -1, class: -1 };

      for (let i = 0; i < Math.min(20, jsonData.length); i++) {
        const row = jsonData[i];
        if (!row || !row.length) continue;
        
        let matches = 0;
        for (let j = 0; j < row.length; j++) {
          const cell = String(row[j] || '').trim().toLowerCase();
          if (cell.includes('اسم الطالب') || cell.includes('الاسم') || cell === 'اسم') {
            colMap.name = j; matches++;
          } else if (cell.includes('رقم الطالب') || cell.includes('السجل المدني') || cell.includes('الهوية') || cell.includes('السجل')) {
            colMap.id = j; matches++;
          } else if (cell.includes('الصف') || cell.includes('المرحلة') || cell.includes('رقم الصف')) {
            colMap.grade = j; matches++;
          } else if (cell.includes('الفصل') || cell.includes('الشعبة')) {
            colMap.class = j; matches++;
          }
        }
        if (colMap.name !== -1) {
          headerRowIdx = i;
          break;
        }
      }

      if (headerRowIdx === -1 || colMap.name === -1) {
        alert('لم يتم العثور على عمود "اسم الطالب" في الملف. تأكد من وجود العناوين الصحيحة.');
        setLoading(false);
        e.target.value = '';
        return;
      }

      const newStudents = [];
      let missing = 0;

      for (let i = headerRowIdx + 1; i < jsonData.length; i++) {
        const row = jsonData[i];
        if (!row || !row.length) continue;
        
        const name = row[colMap.name];
        if (!name) {
          missing++;
          continue;
        }

        const gradeRaw = colMap.grade !== -1 ? row[colMap.grade] : 'غير محدد';
        const grade = extractGrade(gradeRaw);
        const className = colMap.class !== -1 ? String(row[colMap.class]).trim() : 'غير محدد';
        const originalId = colMap.id !== -1 ? String(row[colMap.id] || '').trim() : '';

        newStudents.push({
          record_id: originalId || String(Date.now() + i),
          academic_year_id: activeYear.id,
          name: String(name).trim(),
          grade: grade,
          class_name: className,
          barcode_printed: 0
        });
      }

      await db.students.bulkPut(newStudents);
      await loadStudents();
      alert(`تم استيراد ${newStudents.length} طالب بنجاح!`);
    } catch (err) {
      console.error(err);
      alert('خطأ في قراءة ملف الإكسل. يرجى التأكد من التنسيق.');
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const clearStudents = async () => {
    if (!activeYear) return;
    if (window.confirm('تحذير: سيتم حذف جميع الطلاب والتسليمات للعام الحالي. هل أنت متأكد؟')) {
      await db.transaction('rw', db.students, db.distributions, async () => {
        await db.distributions.where('academic_year_id').equals(activeYear.id).delete();
        await db.students.where('academic_year_id').equals(activeYear.id).delete();
      });
      loadStudents();
    }
  };

  const toggleExclude = async (student) => {
    await db.students.update(student.record_id, { is_excluded: !student.is_excluded });
    loadStudents();
  };

  const addManualStudent = async (e) => {
    e.preventDefault();
    if (!activeYear) return;
    const form = e.target;
    const recordId = form.record_id.value.trim() || String(Date.now());
    
    try {
      await db.students.put({
        record_id: recordId,
        academic_year_id: activeYear.id,
        name: form.name.value.trim(),
        grade: form.grade.value.trim(),
        class_name: form.class_name.value.trim(),
        barcode_printed: 0
      });
      form.reset();
      loadStudents();
    } catch(err) {
      alert('حدث خطأ. ربما الرقم الأكاديمي مكرر؟');
    }
  };

  const filteredStudents = students.filter(s => 
    s.name.includes(searchTerm) || s.record_id.includes(searchTerm)
  );

  return (
    <div className="animate-slide-up">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="fw-bold mb-1">إدارة الطلاب</h2>
          <p className="text-muted m-0">استيراد الطلاب من نظام نور أو إضافتهم يدوياً</p>
        </div>
      </div>

      {!activeYear ? (
        <div className="alert alert-warning text-center glass-panel">يرجى تفعيل عام دراسي أولاً من الإعدادات</div>
      ) : (
        <div className="row g-4">
          <div className="col-12 col-lg-4">
            <div className="glass-panel p-4 mb-4">
              <h5 className="fw-bold mb-3 text-primary d-flex align-items-center"><Upload className="me-2" /> استيراد من Excel</h5>
              <div className="mb-3">
                <input 
                  type="file" 
                  className="form-control form-control-custom" 
                  accept=".xlsx, .xls" 
                  onChange={handleFileUpload} 
                  disabled={loading}
                />
              </div>
              <p className="small text-muted mb-0">التنسيق المطلوب: رقم الهوية/السجل | اسم الطالب | الصف | الفصل</p>
            </div>

            <div className="glass-panel p-4">
              <h5 className="fw-bold mb-3 text-success d-flex align-items-center"><Plus className="me-2" /> إضافة يدوية</h5>
              <form onSubmit={addManualStudent}>
                <input name="name" className="form-control form-control-custom mb-3" placeholder="اسم الطالب (رباعي)" required />
                <input name="record_id" className="form-control form-control-custom mb-3" placeholder="رقم الهوية (اختياري)" />
                <div className="row g-2 mb-3">
                  <div className="col-6"><input name="grade" className="form-control form-control-custom" placeholder="الصف" required /></div>
                  <div className="col-6"><input name="class_name" className="form-control form-control-custom" placeholder="الفصل" required /></div>
                </div>
                <button type="submit" className="btn btn-primary-custom w-100">إضافة الطالب</button>
              </form>
            </div>
          </div>

          <div className="col-12 col-lg-8">
            <div className="glass-panel p-4 h-100 d-flex flex-column">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold m-0">قائمة الطلاب ({students.length})</h5>
                <button className="btn btn-sm btn-outline-danger" onClick={clearStudents}>
                  <Trash2 size={16} className="me-1" /> حذف الكل
                </button>
              </div>
              
              <div className="input-group mb-3">
                <span className="input-group-text bg-transparent border-end-0 text-muted"><Search size={20} /></span>
                <input 
                  type="text" 
                  className="form-control form-control-custom border-start-0" 
                  placeholder="ابحث بالاسم أو الرقم..." 
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                />
              </div>

              <div className="table-responsive flex-grow-1" style={{ maxHeight: '500px' }}>
                <table className="table table-hover align-middle mb-0" style={{ backgroundColor: 'transparent' }}>
                  <thead style={{ position: 'sticky', top: 0, background: 'var(--panel-bg)', backdropFilter: 'blur(10px)' }}>
                    <tr>
                      <th>الرقم</th>
                      <th>اسم الطالب</th>
                      <th>الصف</th>
                      <th>الفصل</th>
                      <th>إجراءات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map(s => (
                      <tr key={s.record_id} className={s.is_excluded ? 'opacity-50' : ''}>
                        <td>{s.record_id}</td>
                        <td className="fw-bold">
                          {s.name}
                          {s.is_excluded && <span className="badge bg-danger ms-2">مستبعد</span>}
                        </td>
                        <td>{s.grade}</td>
                        <td>{s.class_name}</td>
                        <td>
                          <button 
                            className={`btn btn-sm ${s.is_excluded ? 'btn-success' : 'btn-outline-danger'}`}
                            onClick={() => toggleExclude(s)}
                          >
                            {s.is_excluded ? 'تفعيل' : 'استبعاد'}
                          </button>
                        </td>
                      </tr>
                    ))}
                    {filteredStudents.length === 0 && (
                      <tr><td colSpan="5" className="text-center py-4 text-muted">لا يوجد طلاب</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
