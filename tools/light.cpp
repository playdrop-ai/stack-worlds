// Orthographic voxel turntable with ambient occlusion, soft key and cool fill.
// Binary I/O: width, depth, height (u32 little endian) + Z,Y,X,RGBA bytes.
// Result is a square of straight RGBA pixels. Blank margins are transparent.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <iostream>
#ifdef _WIN32
#include <cstdio>
#include <fcntl.h>
#include <io.h>
#endif
#include <stdexcept>
#include <vector>
using namespace std;
constexpr double RAD=3.141592653589793/180.;
struct V {
    double x,y,z;
    V operator+(const V& b)const{return {x+b.x,y+b.y,z+b.z};}
    V operator-(const V& b)const{return {x-b.x,y-b.y,z-b.z};}
    V operator*(double f)const{return {x*f,y*f,z*f};}
    double dot(V b)const{return x*b.x+y*b.y+z*b.z;}
    V unit()const{return *this*(1./sqrt(dot(*this)));}
    double at(int i)const{return i==0 ? x : i==1 ? y : z;}
};
struct Grid {
    int n[3],s[3];
    vector<uint32_t> data;
    bool inside(int x,int y,int z)const{
        return unsigned(x)<unsigned(n[0]) && unsigned(y)<unsigned(n[1]) && unsigned(z)<unsigned(n[2]);
    }
    uint32_t get(int x,int y,int z)const{
        return inside(x,y,z) ? data[x+y*s[1]+z*s[2]] : 0;
    }
    bool solid(V p)const{
        return get(int(floor(p.x)),int(floor(p.y)),int(floor(p.z)))>>24;
    }
    int trace(V start,V dir,int &axis,double limit)const{
        double enter=0,leave=limit;
        int step[3],p[3];
        double dt[3],t[3];
        axis=2;
        for(int i=0;i<3;i++){
            double d=dir.at(i),a=start.at(i);
            if(abs(d)<1e-10)d=1e-10;
            step[i]=d>0 ? 1 : -1;
            dt[i]=abs(1./d);
            double lo=-a/d,hi=(n[i]-a)/d;
            if(lo>hi)swap(lo,hi);
            if(lo>enter){enter=lo;axis=i;}
            leave=min(leave,hi);
        }
        if(leave<=enter)return -1;
        V pt=start+dir*(enter+1e-7);
        for(int i=0;i<3;i++){
            p[i]=clamp(int(floor(pt.at(i))),0,n[i]-1);
            double f=pt.at(i)-p[i];
            t[i]=enter+(step[i]>0?1.-f:f)*dt[i];
        }
        int idx=p[0]+s[1]*p[1]+s[2]*p[2];
        while(true){
            if(data[idx]>>24)return idx;
            int i=t[1]<t[0] ? 1:0;
            if(t[2]<t[i])i=2;
            if(t[i]>=leave)return -1;
            p[i]+=step[i];
            if(unsigned(p[i])>=unsigned(n[i]))return -1;
            idx+=step[i]*s[i];
            axis=i;t[i]+=dt[i];
        }
    }
};
static Grid g;
static V light[5],eye;
static double radius;
static vector<array<uint32_t,3>> cache;
static double contrast;
uint32_t color(int idx,int a){
    auto &saved=cache[idx][a];
    if(saved)return saved;
    const V axis[]={{1,0,0},{0,1,0},{0,0,1}};
    V norm=axis[a]*(eye.at(a)>=0?1.:-1.);
    V center={idx%g.n[0]+.5,idx/g.n[0]%g.n[1]+.5,idx/g.s[2]+.5};
    V exposed=center+norm*.501,adjacent=center+norm;
    double occlusion=0;
    for(int k=1;k<=2;k++)for(int s:{-1,1}){
        V d=axis[(a+k)%3]*s;
        occlusion+=g.solid(adjacent+d)*.054+g.solid(adjacent+d*2+norm)*.018;
    }
    double key=0;
    for(V l:light) {
        double lambert=norm.dot(l);
        if(lambert>0){
            int side;
            key+=lambert*((g.trace(exposed,l,side,radius)<0)?.2:.034);
        }
    }
    double sky=.035*norm.z+.048*(center.z/g.n[2]-.5);
    double bounce=.032*max(0.,norm.dot(eye));
    double r=.805+.363*key+sky+bounce-occlusion;
    double b=.925+.145*key+sky+bounce-occlusion*.77;
    double green=.843+.269*key+sky+bounce-occlusion*.88;
    uint32_t p=g.data[idx];
    auto channel=[](int c,double mult){
        double lit=(c*mult+1.5);
        if(lit>236)lit=236+19*(1-exp((236-lit)/19));
        return uint32_t(clamp(round(lit*contrast+c*(1-contrast)),0.,255.));
    };
    saved=0xff000000 | channel(p&255,r) | (channel((p>>8)&255,green)<<8) | (channel((p>>16)&255,b)<<16);
    return saved;
}
int main(int argc,char** argv)try{
#ifdef _WIN32
    // Do not rewrite CR/LF or stop at byte 0x1a in either binary stream.
    _setmode(_fileno(stdin), _O_BINARY);
    _setmode(_fileno(stdout), _O_BINARY);
#endif
    ios::sync_with_stdio(false);cin.tie(nullptr);
    if(argc!=6)throw runtime_error("side, heading, elevation, light angle, shading");
    int side=stoi(argv[1]);
    if(side<8||side>8192)throw runtime_error("invalid raster size");
    double yaw=stod(argv[2])*RAD,pitch=stod(argv[3])*RAD,angle=stod(argv[4])*RAD;
    contrast=clamp(stod(argv[5]),0.,1.);
    if(!cin.read(reinterpret_cast<char*>(g.n),12))throw runtime_error("missing grid");
    for(int x:g.n)if(x<1||x>1024)throw runtime_error("invalid extent");
    int count=g.n[0]*g.n[1]*g.n[2];
    if(count>70'000'000)throw runtime_error("grid too large");
    g.s[0]=1;g.s[1]=g.n[0];g.s[2]=g.n[0]*g.n[1];
    g.data.resize(count);
    cache.resize(count);
    if(!cin.read(reinterpret_cast<char*>(g.data.data()),count*4))throw runtime_error("short grid");
    V mid={g.n[0]*.5,g.n[1]*.5,g.n[2]*.5};
    radius=2*sqrt(mid.dot(mid))+1;
    eye={sin(yaw)*cos(pitch),-cos(yaw)*cos(pitch),sin(pitch)};
    V right={cos(yaw),sin(yaw),0};
    V up={-sin(yaw)*sin(pitch),cos(yaw)*sin(pitch),cos(pitch)};
    for(int k=0;k<5;k++){
        const double h=angle+.11*cos(k*1.257),p=.915+.11*sin(k*1.257);
        light[k]={sin(h)*cos(p),-cos(h)*cos(p),sin(p)};
    }
    // Frame the occupied cells, excluding empty padding and any invisible origin.
    double xmin=1e9,ymin=1e9,xmax=-1e9,ymax=-1e9;
    for(int i=0;i<count;i++)if(g.data[i]>>24) {
        V d=V{i%g.n[0]+.5,i/g.n[0]%g.n[1]+.5,i/g.s[2]+.5}-mid;
        double x=d.dot(right),y=d.dot(up);
        xmin=min(xmin,x);ymin=min(ymin,y);
        xmax=max(xmax,x);ymax=max(ymax,y);
    }
    if(xmax<xmin)throw runtime_error("empty grid");
    double length=max(xmax-xmin+abs(right.x)+abs(right.y),ymax-ymin+abs(up.x)+abs(up.y)+abs(up.z));
    double unit=length/side*1.12;
    V origin=mid+eye*radius+right*((xmin+xmax)/2)+up*((ymin+ymax)/2);
    vector<uint32_t> image(side*side);
    for(int y=0;y<side;y++)for(int x=0;x<side;x++){
        V pt=origin+right*((x+.5-side*.5)*unit)+up*((side*.5-y-.5)*unit);
        int a=0;
        int idx=g.trace(pt,eye*-1,a,radius*2);
        if(idx>=0)image[y*side+x]=color(idx,a);
    }
    cout.write(reinterpret_cast<const char*>(image.data()),side*side*4);
    return cout?0:1;
}catch(const exception&e){
    cerr<<e.what()<<endl;return 1;
}
