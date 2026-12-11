import React from 'react';
import { NavLink } from 'react-router-dom';
import logoImg from '../../assets/logo.png';

export const Sidebar: React.FC = () => {
  const navItems = [
    { label: 'Dashboard', icon: 'grid_view', path: '/' },
    { label: 'New Admission', icon: 'person_add', path: '/admissions/new' },
    { label: 'Students', icon: 'groups', path: '/students' },
    { label: 'Courses', icon: 'menu_book', path: '/courses' },
    { label: 'Batches', icon: 'schedule', path: '/batches' },
    { label: 'Payments', icon: 'payments', path: '/payments' },
    { label: 'Exams', icon: 'quiz', path: '/exams' },
    { label: 'Reports', icon: 'analytics', path: '/reports' },
    { label: 'Settings', icon: 'settings', path: '/settings' },
  ];

  return (
    <aside className="w-[260px] min-w-[260px] bg-inverse-surface text-on-inverse-surface flex flex-col min-h-screen border-r border-outline-variant/10 select-none">
      {/* Brand Header */}
      <div className="p-5 flex items-center gap-3 border-b border-white/10">
        <img
          src={logoImg}
          alt="Param Computers Logo"
          className="w-8 h-8 object-contain rounded"
        />
        <div className="flex flex-col">
          <h1 className="font-title-sm text-title-sm text-white font-bold leading-tight tracking-tight m-0">
            Param Computers
          </h1>
          <span className="font-label-caps text-[10px] text-white/60 uppercase tracking-widest font-semibold mt-0.5">
            Admission System
          </span>
        </div>
      </div>

      {/* Navigation Menu */}
      <nav className="flex-1 p-3 flex flex-col gap-1 overflow-y-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-DEFAULT font-body-md text-body-md transition-colors cursor-pointer text-white/70 hover:bg-white/10 hover:text-white ${
                isActive
                  ? 'bg-primary text-on-primary font-medium shadow-sm hover:bg-primary hover:text-on-primary'
                  : ''
              }`
            }
          >
            <span
              className="material-symbols-outlined text-[20px]"
              data-icon={item.icon}
            >
              {item.icon}
            </span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Footer User / System Info */}
      <div className="p-4 border-t border-white/10 flex items-center gap-3 bg-white/5">
        <div className="w-8 h-8 rounded-full bg-primary-fixed-dim/30 text-on-primary-fixed flex items-center justify-center font-title-sm text-title-sm font-bold border border-primary-fixed/40">
          A
        </div>
        <div className="flex flex-col min-w-0 flex-1">
          <span className="font-body-sm text-body-sm text-white font-medium truncate">
            Admin Institute
          </span>
          <div className="flex items-center justify-between gap-1">
            <span className="font-label-caps text-[10px] text-white/50 truncate">
              Single Admin PC
            </span>
            <span className="font-mono text-[10px] text-white/40 font-normal">
              v{__APP_VERSION__}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
};
