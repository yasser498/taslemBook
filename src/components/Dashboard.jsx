import React, { useState, useEffect } from 'react';
import { db, dbService } from '../services/db';
import { Users, CheckCircle, Clock, Book, Archive } from 'lucide-react';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';

ChartJS.register(ArcElement, Tooltip, Legend);

export default function Dashboard() {
  const [stats, setStats] = useState({ total: 0, distributed: 0, remaining: 0, inventory: 0, remainingBooks: 0 });
  const [activeYear, setActiveYear] = useState(null);

  useEffect(() => {
    const loadStats = async () => {
      const year = await dbService.getActiveYear();
      if (!year) return;
      setActiveYear(year);

      const students = await db.students.where('academic_year_id').equals(year.id).toArray();
      const dists = await db.distributions.where('academic_year_id').equals(year.id).toArray();
      const inventory = await db.booksInventory.where('academic_year_id').equals(year.id).toArray();

      const totalStudents = students.length;
      const distributed = dists.length;
      const remaining = totalStudents > distributed ? totalStudents - distributed : 0;
      
      let totalInventory = 0;
      inventory.forEach(inv => {
        totalInventory += (inv.cartons * inv.copies_per_carton) + inv.extra_copies;
      });

      // Compute stats by class
      const classMap = {};
      students.forEach(s => {
         const key = `${s.grade} - ${s.class_name}`;
         if (!classMap[key]) classMap[key] = { name: key, total: 0, distributed: 0 };
         classMap[key].total += 1;
         
         const hasDist = dists.some(d => d.student_id === s.record_id);
         if (hasDist) classMap[key].distributed += 1;
      });

      const classesStats = Object.values(classMap).sort((a, b) => {
         const pctA = a.total > 0 ? (a.distributed / a.total) : 0;
         const pctB = b.total > 0 ? (b.distributed / b.total) : 0;
         if (pctB !== pctA) return pctB - pctA;
         return b.distributed - a.distributed;
      });

      const topClasses = classesStats.slice(0, 3).filter(c => c.distributed > 0);

      const remainingBooks = totalInventory - distributed;

      setStats({ 
        total: totalStudents, 
        distributed, 
        remaining, 
        inventory: totalInventory,
        remainingBooks,
        classes: classesStats,
        topClasses
      });
    };

    loadStats();
    // Re-load stats periodically to keep dashboard live
    const interval = setInterval(loadStats, 5000);
    return () => clearInterval(interval);
  }, []);

  const chartData = {
    labels: ['تم التسليم', 'متبقي'],
    datasets: [
      {
        data: [stats.distributed, stats.remaining],
        backgroundColor: ['#10b981', '#f59e0b'],
        borderWidth: 0,
      },
    ],
  };

  const chartOptions = {
    cutout: '75%',
    plugins: {
      legend: { position: 'bottom', labels: { color: '#0f172a', font: { family: 'Tajawal', size: 14 } } }
    }
  };

  return (
    <div className="animate-slide-up">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="fw-bold mb-1">لوحة القيادة</h2>
          <p className="text-muted m-0">نظرة عامة على الإحصائيات المباشرة</p>
        </div>
        {activeYear && (
          <div className="badge bg-primary fs-6 p-2 rounded-pill shadow-sm">
            العام النشط: {activeYear.name}
          </div>
        )}
      </div>

      {!activeYear ? (
        <div className="alert alert-warning text-center glass-panel">
          يرجى تفعيل عام دراسي من الإعدادات للبدء
        </div>
      ) : (
        <>
          <div className="row row-cols-1 row-cols-md-2 row-cols-lg-5 g-3 mb-4">
            <div className="col">
              <div className="glass-card d-flex align-items-center h-100 p-3 shadow-sm" style={{ borderBottom: '4px solid #3b82f6', transition: 'all 0.3s ease' }} onMouseOver={e => e.currentTarget.style.transform = 'translateY(-5px)'} onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}>
                <div className="bg-primary bg-opacity-10 p-3 rounded-circle me-3 ms-3">
                  <Users size={28} className="text-primary" />
                </div>
                <div>
                  <p className="text-muted mb-0 small fw-bold">إجمالي الطلاب</p>
                  <h3 className="fw-bold m-0">{stats.total}</h3>
                </div>
              </div>
            </div>
            
            <div className="col">
              <div className="glass-card d-flex align-items-center h-100 p-3 shadow-sm" style={{ borderBottom: '4px solid #10b981', transition: 'all 0.3s ease' }} onMouseOver={e => e.currentTarget.style.transform = 'translateY(-5px)'} onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}>
                <div className="bg-success bg-opacity-10 p-3 rounded-circle me-3 ms-3">
                  <CheckCircle size={28} className="text-success" />
                </div>
                <div>
                  <p className="text-muted mb-0 small fw-bold">تم التسليم</p>
                  <h3 className="fw-bold m-0 text-success">{stats.distributed}</h3>
                </div>
              </div>
            </div>
            
            <div className="col">
              <div className="glass-card d-flex align-items-center h-100 p-3 shadow-sm" style={{ borderBottom: '4px solid #f59e0b', transition: 'all 0.3s ease' }} onMouseOver={e => e.currentTarget.style.transform = 'translateY(-5px)'} onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}>
                <div className="bg-warning bg-opacity-10 p-3 rounded-circle me-3 ms-3">
                  <Clock size={28} className="text-warning" />
                </div>
                <div>
                  <p className="text-muted mb-0 small fw-bold">الطلاب المتبقين</p>
                  <h3 className="fw-bold m-0 text-warning">{stats.remaining}</h3>
                </div>
              </div>
            </div>

            <div className="col">
              <div className="glass-card d-flex align-items-center h-100 p-3 shadow-sm" style={{ borderBottom: '4px solid #0ea5e9', transition: 'all 0.3s ease' }} onMouseOver={e => e.currentTarget.style.transform = 'translateY(-5px)'} onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}>
                <div className="bg-info bg-opacity-10 p-3 rounded-circle me-3 ms-3">
                  <Book size={28} className="text-info" />
                </div>
                <div>
                  <p className="text-muted mb-0 small fw-bold">مخزون الكتب</p>
                  <h3 className="fw-bold m-0 text-info">{stats.inventory}</h3>
                </div>
              </div>
            </div>

            <div className="col">
              <div className="glass-card d-flex align-items-center h-100 p-3 shadow-sm" style={{ borderBottom: '4px solid #8b5cf6', transition: 'all 0.3s ease' }} onMouseOver={e => e.currentTarget.style.transform = 'translateY(-5px)'} onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}>
                <div className="bg-purple bg-opacity-10 p-3 rounded-circle me-3 ms-3" style={{ backgroundColor: 'rgba(139, 92, 246, 0.1)' }}>
                  <Archive size={28} style={{ color: '#8b5cf6' }} />
                </div>
                <div>
                  <p className="text-muted mb-0 small fw-bold">المتبقي من الكتب</p>
                  <h3 className="fw-bold m-0" style={{ color: '#8b5cf6' }}>{stats.remainingBooks}</h3>
                </div>
              </div>
            </div>
          </div>

          <div className="row g-4">
            <div className="col-12 col-lg-5">
              <div className="glass-panel p-4 text-center h-100 d-flex flex-column justify-content-center">
                <h5 className="fw-bold mb-4">نسبة الإنجاز</h5>
                <div style={{ maxWidth: '250px', margin: '0 auto' }}>
                  <Doughnut data={chartData} options={chartOptions} />
                </div>
                <h3 className="mt-4 fw-bold gradient-text">
                  {stats.total > 0 ? Math.round((stats.distributed / stats.total) * 100) : 0}%
                </h3>
              </div>
            </div>

            {/* Detailed Class Breakdown */}
            <div className="col-12 col-lg-7">
              <div className="glass-panel p-4 h-100 d-flex flex-column">
                <h5 className="fw-bold mb-4 d-flex align-items-center">
                  <Book className="me-2 text-primary" /> تفاصيل التسليم لكل فصل
                </h5>
                <div className="table-responsive flex-grow-1" style={{ maxHeight: '350px' }}>
                  <table className="table table-hover align-middle mb-0 text-center" style={{ backgroundColor: 'transparent', fontSize: '14px' }}>
                    <thead style={{ position: 'sticky', top: 0, background: 'var(--panel-bg)' }}>
                      <tr>
                        <th className="text-start">الصف والفصل</th>
                        <th>إجمالي الطلاب</th>
                        <th className="text-success">مستلم</th>
                        <th className="text-danger">غير مستلم</th>
                        <th>نسبة الإنجاز</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(stats.classes || []).map((cls, idx) => {
                        const notDist = cls.total - cls.distributed;
                        const pct = cls.total > 0 ? Math.round((cls.distributed / cls.total) * 100) : 0;
                        return (
                          <tr key={idx}>
                            <td className="text-start fw-bold">{cls.name}</td>
                            <td>{cls.total}</td>
                            <td className="text-success fw-bold">{cls.distributed}</td>
                            <td className="text-danger">{notDist}</td>
                            <td>
                              <div className="d-flex align-items-center justify-content-center gap-2">
                                <div className="progress flex-grow-1" style={{ height: '8px' }}>
                                  <div className="progress-bar bg-success" role="progressbar" style={{ width: `${pct}%` }}></div>
                                </div>
                                <span className="small fw-bold" style={{ minWidth: '35px' }}>{pct}%</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {(!stats.classes || stats.classes.length === 0) && (
                        <tr><td colSpan="5" className="text-muted py-4">لا توجد بيانات للفصول</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

        </>
      )}
    </div>
  );
}
