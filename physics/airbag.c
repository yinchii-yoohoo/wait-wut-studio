// Airbag cloth: two round panels sewn at the rim, blown up by gas, wrapped round the dummy (one-way: the dummy's motion is given).
// in: text on stdin (see airbag.py)  out: raw float32 positions, one block per saved frame
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
typedef double D; static int NV,NE,NT,NS,NF,SUB; static D dt;
int main(int c,char**v){ FILE*f=fopen(v[1],"rb"); int h[6]; fread(h,4,6,f); NV=h[0];NE=h[1];NT=h[2];NS=h[3];NF=h[4];SUB=h[5]; fread(&dt,8,1,f);
 D*x=malloc(24*NV),*p=malloc(24*NV),*u=calloc(3*NV,8),*L=malloc(8*NE),*sph=malloc(8*NF*NS*7),*kk=malloc(8*NF); int*e=malloc(8*NE),*t=malloc(12*NT),*pin=malloc(4*NV); D*hub=malloc(24*NV),*n=malloc(24*NV);
 fread(x,8,3*NV,f);fread(hub,8,3*NV,f);fread(pin,4,NV,f);fread(e,4,2*NE,f);fread(L,8,NE,f);fread(t,4,3*NT,f);fread(sph,8,NF*NS*7,f);fread(kk,8,NF,f);fclose(f); FILE*o=fopen(v[2],"wb"); float*w=malloc(12*NV); D hs=dt/SUB;
 D ax[3]={cos(.42),sin(.42),0}, W[3]={.575,.955,.38};
 for(int F=0;F<NF;F++){ for(int s=0;s<SUB&&F;s++){ D a=(s+1.)/SUB,k=kk[F-1]*(1-a)+kk[F]*a; memset(n,0,24*NV); D vol=0; for(int i=0;i<NT;i++){int A=t[3*i]*3,B=t[3*i+1]*3,C=t[3*i+2]*3; D p1[3],p2[3],q[3]; for(int j=0;j<3;j++){p1[j]=x[B+j]-x[A+j];p2[j]=x[C+j]-x[A+j];} q[0]=p1[1]*p2[2]-p1[2]*p2[1];q[1]=p1[2]*p2[0]-p1[0]*p2[2];q[2]=p1[0]*p2[1]-p1[1]*p2[0]; for(int j=0;j<3;j++){n[A+j]+=q[j];n[B+j]+=q[j];n[C+j]+=q[j];} vol+=(x[A]-W[0])*q[0]+(x[A+1]-W[1])*q[1]+(x[A+2]-W[2])*q[2]; } vol/=6; D V1=.045*k*k*k+1e-6, pr=k>.02?fmin(3.2,pow(V1/fmax(vol,.15*V1),1.3))*3.0e7*k:0;
   D damp=exp(-20*hs); for(int i=0;i<NV;i++)for(int j=0;j<3;j++){int q=3*i+j; u[q]=(u[q]+hs*pr*n[q]/6*1.)*damp; } for(int i=0;i<NV;i++){D m=sqrt(u[3*i]*u[3*i]+u[3*i+1]*u[3*i+1]+u[3*i+2]*u[3*i+2]);D g=m>45?45/m:1;for(int j=0;j<3;j++){u[3*i+j]*=g;p[3*i+j]=x[3*i+j]+hs*u[3*i+j];}}
   D sc=.12+.88*k; for(int it=0;it<24;it++){ for(int i=0;i<NE;i++){int A=e[2*i]*3,B=e[2*i+1]*3; D d[3]={p[B]-p[A],p[B+1]-p[A+1],p[B+2]-p[A+2]},l=sqrt(d[0]*d[0]+d[1]*d[1]+d[2]*d[2])+1e-12,r=L[i]*sc; D g=l>r?.5*(l-r)/l:.02*(l-r)/l; int pa=pin[A/3],pb=pin[B/3]; D wa=pa==1?0:1,wb=pb==1?0:1; if(wa+wb==0)continue; for(int j=0;j<3;j++){p[A+j]+=g*d[j]*2*wa/(wa+wb);p[B+j]-=g*d[j]*2*wb/(wa+wb);} }
    for(int i=0;i<NV;i++){ if(pin[i]==1){for(int j=0;j<3;j++)p[3*i+j]=hub[3*i+j];continue;} if(it%4!=3&&it<20)continue; D*q=p+3*i;
      // steering wheel plane (the bag sits in front of it), windscreen, dash
      D dd=(q[0]-W[0])*ax[0]+(q[1]-W[1])*ax[1]+(q[2]-W[2])*ax[2], ry=-(q[0]-W[0])*ax[1]+(q[1]-W[1])*ax[0], rr=sqrt(ry*ry+(q[2]-W[2])*(q[2]-W[2])); if(rr<.19&&dd>-.022){D m=dd+.022;for(int j=0;j<3;j++)q[j]-=m*ax[j];}
      D gl=1.365-(q[0]-.545)*.5046; if(q[1]>gl-.01)q[1]=gl-.01; if(q[1]<1.07&&q[0]>.74)q[0]=.74;
      for(int m=0;m<NS;m++){ D*S0=sph+((F-1)*NS+m)*7,*S1=sph+(F*NS+m)*7,A[3],B[3]; for(int j=0;j<3;j++){A[j]=S0[j]*(1-a)+S1[j]*a;B[j]=S0[3+j]*(1-a)+S1[3+j]*a;} D ab[3]={B[0]-A[0],B[1]-A[1],B[2]-A[2]},ll=ab[0]*ab[0]+ab[1]*ab[1]+ab[2]*ab[2]+1e-12,g=((q[0]-A[0])*ab[0]+(q[1]-A[1])*ab[1]+(q[2]-A[2])*ab[2])/ll; g=g<0?0:g>1?1:g; D z[3]; for(int j=0;j<3;j++)z[j]=q[j]-A[j]-g*ab[j]; D r=sqrt(z[0]*z[0]+z[1]*z[1]+z[2]*z[2])+1e-9,R=S1[6]; if(r<R)for(int j=0;j<3;j++)q[j]+=z[j]/r*(R-r); } } }
   for(int i=0;i<3*NV;i++){u[i]=(p[i]-x[i])/hs*.985;x[i]=p[i];} }
  for(int i=0;i<3*NV;i++)w[i]=x[i]; fwrite(w,4,3*NV,o); } return 0; }
