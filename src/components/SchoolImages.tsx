import React, { useState } from 'react';
import { GraduationCap } from 'lucide-react';

const BASE_URL = import.meta.env.BASE_URL || '/';

export const SCHOOL_EMBLEM_SRC = `${BASE_URL}assets/aistudio/cropped-logo-khanu512_8972c15f.png`;
export const SCHOOL_CAMPUS_SRC = `${BASE_URL}assets/aistudio/BG1_626c8e36.PNG`;

export const SchoolEmblem: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${className} rounded-full bg-[#4B236E] text-[#E9DAF5] flex items-center justify-center shrink-0`}
        aria-label="ตราโรงเรียนขาณุวิทยา"
      >
        <GraduationCap className="w-1/2 h-1/2" />
      </div>
    );
  }

  return (
    <img
      src={SCHOOL_EMBLEM_SRC}
      alt="ตราโรงเรียนขาณุวิทยา"
      onError={() => setFailed(true)}
      className={`${className} object-contain bg-transparent shrink-0`}
    />
  );
};

export const CampusBanner: React.FC<{ className?: string }> = ({ className = 'h-48 sm:h-60' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${className} w-full rounded-xl bg-gradient-to-br from-[#4B236E] via-[#5E2F87] to-[#361752]`}
      />
    );
  }

  return (
    <img
      src={SCHOOL_CAMPUS_SRC}
      alt="อาคารหอประชุมอาจาริยอินทนิล โรงเรียนขาณุวิทยา"
      onError={() => setFailed(true)}
      className={`${className} w-full object-cover object-center`}
    />
  );
};
