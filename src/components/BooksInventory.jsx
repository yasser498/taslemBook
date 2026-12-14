import React, { useState, useEffect } from 'react';
import { db, dbService } from '../services/db';
import { BookPlus, Printer } from 'lucide-react';

export default function BooksInventory() {
  const [books, setBooks] = useState([]);
  const [stats, setStats] = useState([]);
  const [activeYear, setActiveYear] = useState(null);
  const [schoolInfo, setSchoolInfo] = useState({ name: '', dept: '' });
  const [formData, setFormData] = useState({ grade: '', cartons: 0, copiesPerCarton: 0, extraCopies: 0 });
  const totalCalculated = (formData.cartons * formData.copiesPerCarton) + formData.extraCopies;

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const year = await dbService.getActiveYear();
      setActiveYear(year);
      
      const sName = await dbService.getSetting('schoolName');
      const eDept = await dbService.getSetting('eduDept');
      setSchoolInfo({ name: sName, dept: eDept });

      if (!year) return;

      const res = await db.booksInventory.where('academic_year_id').equals(year.id).toArray();
      setBooks(res);
      
      const allDists = await db.distributions.where('academic_year_id').equals(year.id).toArray();
      const allStudents = await db.students.where('academic_year_id').equals(year.id).toArray();
      
      // Group students by grade to get counts
      const counts = {};
      const distsByGrade = {};
      
      allStudents.forEach(s => {
        counts[s.grade] = (counts[s.grade] || 0) + 1;
        const hasDist = allDists.some(d => d.student_id === s.record_id);
        if (hasDist) distsByGrade[s.grade] = (distsByGrade[s.grade] || 0) + 1;
      });
      
      const statsArr = Object.keys(counts).map(grade => ({
        grade,
        count: counts[grade],
        distributed: distsByGrade[grade] || 0
      }));
      setStats(statsArr);
    } catch (e) { console.error(e); }
  };

  const handleEditGrade = (grade) => {
    const existing = books.find(b => b.grade === grade);
    if (existing) {
      setFormData({
        grade: existing.grade,
        cartons: existing.cartons,
        copiesPerCarton: existing.copies_per_carton,
        extraCopies: existing.extra_copies
      });
    } else {
      setFormData({ grade: grade, cartons: 0, copiesPerCarton: 0, extraCopies: 0 });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSave = async () => {
    if (!formData.grade) {
      alert('الرجاء الضغط على الصف من الأسفل لاختياره أولاً!');
      return;
    }
    if (!activeYear) return;
    try {
      // Delete existing record for this grade in this year
      const existing = books.find(b => b.grade === formData.grade);
      if (existing) {
        await db.booksInventory.delete(existing.id);
      }
      
      await db.booksInventory.add({
        academic_year_id: activeYear.id,
        grade: formData.grade,
        cartons: formData.cartons,
        copies_per_carton: formData.copiesPerCarton,
        extra_copies: formData.extraCopies
      });

      setFormData({ grade: '', cartons: 0, copiesPerCarton: 0, extraCopies: 0 });
      loadData();
    } catch (e) { console.error(e); }
  };

  const getComparison = (grade) => {
    const totalBooks = books.filter(b => b.grade === grade).reduce((sum, b) => sum + (b.cartons * b.copies_per_carton) + b.extra_copies, 0);
    const totalStudents = stats.find(s => s.grade === grade)?.count || 0;
    const diff = totalBooks - totalStudents;
    
    if (diff > 0) return { status: 'فائض', diff: diff, color: 'text-success' };
    if (diff < 0) return { status: 'عجز', diff: Math.abs(diff), color: 'text-danger' };
    return { status: 'مطابق', diff: 0, color: 'text-primary' };
  };

  const currentDateTime = new Date();
  const reportDate = currentDateTime.toLocaleDateString('ar-SA');
  const reportTime = currentDateTime.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });

  const getFormattedDept = (dept) => {
    if (!dept) return 'إدارة التعليم ................';
    const cleanDept = dept.replace(/^(إدارة|ادارة)\s+(التعليم|تعليم)\s*(بمحافظة|بمنطقة|في)?\s*/i, '').trim();
    return `إدارة التعليم ${cleanDept}`;
  };

  const getFormattedSchool = (name) => {
    if (!name) return 'المدرسة: ................';
    const cleanName = name.replace(/^(مدرسة)\s*/i, '').trim();
    const excludePrefix = /^(ثانوية|الثانوية|متوسطة|المتوسطة|متوسط|ابتدائية|الابتدائية|إبتدائية|أبتدائية|ابتدائي|إبتدائي|أبتدائي)/i;
    return excludePrefix.test(cleanName) ? cleanName : `مدرسة ${cleanName}`;
  };

  if (!activeYear) return <div className="alert alert-warning text-center glass-panel">يرجى تفعيل عام دراسي من الإعدادات</div>;

  return (
    <div className="animate-slide-up">
      <div className="d-flex justify-content-between align-items-center mb-4 d-print-none">
        <div>
          <h2 className="fw-bold mb-1">إدارة الكتب المستلمة (المخزون)</h2>
          <p className="text-muted m-0">تسجيل ومقارنة الكميات مع أعداد الطلاب</p>
        </div>
        <button className="btn btn-primary-custom shadow-sm" onClick={() => window.print()}>
          <Printer className="me-2" /> طباعة تقرير الجرد
        </button>
      </div>

      <div className="glass-panel p-4 mb-4 border-info d-print-none">
        <h5 className="mb-4 fw-bold text-info d-flex align-items-center"><BookPlus size={20} className="me-2"/> تسجيل كميات جديدة</h5>
        <div className="row g-3 align-items-end">
          <div className="col-md-3">
            <label className="form-label text-muted">الصف</label>
            <input type="text" className="form-control form-control-custom" value={formData.grade} readOnly placeholder="اختر الصف من الأسفل..." />
          </div>
          <div className="col-md-2">
            <label className="form-label text-muted">عدد الكراتين</label>
            <input type="number" className="form-control form-control-custom" value={formData.cartons} onChange={e => setFormData({...formData, cartons: parseInt(e.target.value) || 0})} />
          </div>
          <div className="col-md-2">
            <label className="form-label text-muted">النسخ / كرتون</label>
            <input type="number" className="form-control form-control-custom" value={formData.copiesPerCarton} onChange={e => setFormData({...formData, copiesPerCarton: parseInt(e.target.value) || 0})} />
          </div>
          <div className="col-md-2">
            <label className="form-label text-muted">النسخ الإضافية</label>
            <input type="number" className="form-control form-control-custom" value={formData.extraCopies} onChange={e => setFormData({...formData, extraCopies: parseInt(e.target.value) || 0})} />
          </div>
          <div className="col-md-3 d-flex flex-column justify-content-end">
            <span className="text-success small fw-bold mb-1 d-block">إجمالي النسخ: {totalCalculated} نسخة</span>
            <button className="btn btn-primary-custom w-100" onClick={handleSave}>حفظ وإضافة</button>
          </div>
        </div>
        <div className="text-muted small mt-3">
          <i className="opacity-75">* طريقة الحساب: (عدد الكراتين × النسخ في الكرتون الواحد) + النسخ الإضافية = إجمالي الكتب المدخلة.</i>
        </div>
        <div className="mt-4">
          <h6 className="text-muted mb-2">الصفوف المتاحة في قاعدة الطلاب (اضغط على الصف لاختياره):</h6>
          <div className="d-flex flex-wrap gap-2">
            {stats.length === 0 && <span className="text-muted small">قم باستيراد الطلاب أولاً ليتم التعرف على الصفوف.</span>}
            {Array.from(new Set(stats.map(s => s.grade))).map(g => (
              <button 
                key={g} 
                className={`btn btn-sm rounded-pill ${formData.grade === g ? 'btn-primary-custom' : 'btn-outline-secondary'}`} 
                onClick={() => handleEditGrade(g)}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
      </div>
      
      <div className="glass-panel p-4 print-container">
        <h5 className="fw-bold mb-4 d-print-none">ملخص المخزون الشامل والتسليم</h5>
        <div className="table-responsive">
            <table className="table table-hover table-bordered border-dark align-middle mb-0 text-dark text-center" style={{ backgroundColor: 'transparent', fontSize: '14px' }}>
            <thead className="table-light">
                {/* Official Header & Title inside thead to repeat on page breaks when printing */}
                <tr className="border-0 d-none d-print-table-row">
                  <td colSpan="7" className="border-0 bg-white p-0 text-dark">
                    <div className="d-flex justify-content-between align-items-start border-bottom border-dark border-2 pb-3 mb-4 mt-2">
                      <div className="text-center" style={{ lineHeight: '1.6', fontSize: '14px', width: '33%' }}>
                        <div className="fw-bold">المملكة العربية السعودية</div>
                        <div className="fw-bold">وزارة التعليم</div>
                        <div className="fw-bold">{getFormattedDept(schoolInfo.dept)}</div>
                        <div className="fw-bold">{getFormattedSchool(schoolInfo.name)}</div>
                      </div>
                      <div className="text-center" style={{ width: '33%' }}>
                        <img 
                          src="https://upload.wikimedia.org/wikipedia/ar/1/17/Saudi_Ministry_of_Education_Logo_2025.png" 
                          alt="شعار الوزارة" 
                          style={{ height: '90px', objectFit: 'contain' }}
                        />
                      </div>
                      <div className="text-end" style={{ lineHeight: '1.6', fontSize: '14px', width: '33%' }}>
                        <div className="fw-bold">تاريخ التقرير: <span dir="ltr">{reportDate}</span></div>
                        <div className="fw-bold">وقت التقرير: <span dir="ltr">{reportTime}</span></div>
                        <div className="fw-bold">العام الدراسي: {activeYear?.name}</div>
                      </div>
                    </div>
                    
                    <div className="text-center mb-4">
                      <h4 className="fw-bold text-decoration-underline" style={{ lineHeight: '2' }}>
                        تقرير جرد المخزون وحالة التسليم الشاملة
                      </h4>
                    </div>
                  </td>
                </tr>

                <tr>
                <th>الصف</th>
                <th className="text-primary">إجمالي المخزون (الكتب)</th>
                <th>إجمالي الطلاب</th>
                <th className="text-success">تم تسليمه</th>
                <th className="text-danger">لم يتم تسليمه</th>
                <th className="text-info">المتبقي في المخزون</th>
                <th>حالة العجز/الفائض</th>
                </tr>
            </thead>
            <tbody>
                {Array.from(new Set([...books.map(b => b.grade), ...stats.map(s => s.grade)])).map(grade => {
                const comp = getComparison(grade);
                const totalBooks = books.filter(b => b.grade === grade).reduce((sum, b) => sum + (b.cartons * b.copies_per_carton) + b.extra_copies, 0);
                const statObj = stats.find(s => s.grade === grade) || { count: 0, distributed: 0 };
                const notDistributed = statObj.count - statObj.distributed;
                const remainingStock = totalBooks - statObj.distributed;

                return (
                    <tr key={grade} onClick={() => handleEditGrade(grade)} title="انقر لتعديل بيانات هذا الصف" style={{ cursor: 'pointer' }}>
                    <td className="fw-bold text-start">{grade}</td>
                    <td className="fw-bold text-primary">{totalBooks}</td>
                    <td>{statObj.count}</td>
                    <td className="text-success fw-bold">{statObj.distributed}</td>
                    <td className="text-danger">{notDistributed}</td>
                    <td className="text-info fw-bold">{remainingStock}</td>
                    <td>
                      <span className={`badge ${comp.diff >= 0 ? 'bg-success' : 'bg-danger'} rounded-pill px-3`}>
                        {comp.status} ({Math.abs(comp.diff)})
                      </span>
                    </td>
                    </tr>
                );
                })}
            </tbody>
            </table>
            
            {/* Footer Signatures */}
            <div className="mt-5 pt-3 d-none d-print-flex justify-content-between fw-bold text-center" style={{ fontSize: '14px' }}>
              <div style={{ width: '30%' }}>
                <p>أمين المستودع</p>
                <p className="mt-4">........................</p>
              </div>
              <div style={{ width: '30%' }}>
                <p>الختم الرسمي</p>
              </div>
              <div style={{ width: '30%' }}>
                <p>مدير المدرسة</p>
                <p className="mt-4">........................</p>
              </div>
            </div>
        </div>
      </div>

      <style>{`
        @media print {
          @page { margin: 0; size: A4 portrait; }
          body, html { margin: 0; padding: 0; background: white !important; }
          body * { visibility: hidden; }
          .d-print-none { display: none !important; }
          
          #root, .app-container, .main-content { 
            width: 100% !important; 
            max-width: 100% !important; 
            margin: 0 !important; 
            padding: 0 !important; 
            overflow: visible !important;
          }

          .print-container, .print-container * { visibility: visible; }
          .print-container { 
            position: absolute; 
            left: 0; 
            top: 0; 
            width: 100% !important;
            margin: 0;
            padding: 15mm !important;
            background: white !important;
            box-shadow: none !important;
            border: none !important;
          }

          table th, table td { 
            border: 1px solid black !important; 
            padding: 8px !important; 
            color: black !important;
          }
        }
      `}</style>
    </div>
  );
}
