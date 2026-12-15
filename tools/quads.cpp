// Greedy voxel skin. The texture stores all colors on a rectangle, so a
// checkerboard floor can still be drawn with just two triangles.
// stdin: little endian width/depth/height (u32), RGBA in Z,Y,X order.
// stdout: u32 quadCount, atlasWidth, atlasHeight, exposedFaces, then
// 9 u32 per quad (axis, positive, plane, u, v, width, height, tx, ty)
// followed by an RGB atlas. This helper expects a little endian machine.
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
struct Rectangle {
    int axis, positive, plane, u, v, w, h, tx, ty;
};
static_assert(sizeof(Rectangle) == 9*4);
int main() try {
#ifdef _WIN32
    // Do not rewrite CR/LF or stop at byte 0x1a in either binary stream.
    _setmode(_fileno(stdin), _O_BINARY);
    _setmode(_fileno(stdout), _O_BINARY);
#endif
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    array<uint32_t,3> size{};
    if (!cin.read(reinterpret_cast<char*>(size.data()),12))
        throw runtime_error("missing grid size");
    for(auto n:size) if(n==0 || n>1024) throw runtime_error("invalid extent");
    const uint64_t count=uint64_t(size[0])*size[1]*size[2];
    if(count>70'000'000) throw runtime_error("grid too large");
    vector<uint32_t> color(count);
    if(!cin.read(reinterpret_cast<char*>(color.data()),count*4))
        throw runtime_error("short grid");
    int stride[3]={1,int(size[0]),int(size[0]*size[1])};
    vector<Rectangle> quads;
    uint64_t area=0;
    uint32_t exposed=0;
    int largest=8;
    for (int axis=0;axis<3;axis++) {
        const int U=(axis+1)%3,V=(axis+2)%3;
        const int width=size[U],height=size[V],n=size[axis];
        vector<uint8_t> mask(width*height);
        for (int k=0;k<n;k++) {
            bool covered=false;
            for(int y=0;y<height;y++){
                int i=k*stride[axis]+y*stride[V];
                for(int x=0;x<width;x++,i+=stride[U]){
                    unsigned bits=0;
                    if(color[i]>>24) {
                        if(k==0 || !(color[i-stride[axis]]>>24)) bits|=1;
                        if(k==n-1 || !(color[i+stride[axis]]>>24)) bits|=2;
                    }
                    mask[y*width+x]=bits;
                    covered|=bits!=0;
                }
            }
            if(!covered) continue;
            for (int sign=0;sign<2;sign++){
                const int flag=1<<sign;
                for (int v=0;v<height;v++) for(int u=0;u<width;){
                    if(!(mask[v*width+u]&flag)){u++;continue;}
                    int w=1,h=1;
                    while(u+w<width && (mask[v*width+u+w]&flag)) w++;
                    while(v+h<height){
                        int j=0;
                        while(j<w && (mask[(v+h)*width+u+j]&flag)) j++;
                        if(j!=w)break;
                        h++;
                    }
                    for(int j=0;j<h;j++)for(int i=0;i<w;i++) mask[(v+j)*width+u+i]&=~flag;
                    quads.push_back({axis,sign,k+sign,u,v,w,h,0,0});
                    if(quads.size()>2'000'000) throw runtime_error("too many rectangles");
                    area+=uint64_t(w+2)*(h+2); largest=max(largest,max(w,h)+2);
                    exposed+=w*h;
                    u+=w;
                }
            }
        }
    }
    if(quads.empty())throw runtime_error("empty grid");
    stable_sort(quads.begin(),quads.end(),[](const auto& a,const auto& b){
        return a.h!=b.h ? a.h>b.h : a.w>b.w;
    });
    const int width=(max(largest,int(ceil(sqrt(double(area))*1.06)))+3)&~3;
    int x=0,y=0,row=0;
    for(auto &q:quads) {
        if(x+q.w+2>width){y+=row;row=0;x=0;}
        q.tx=x+1;q.ty=y+1;
        row=max(row,q.h+2);
        x+=q.w+2;
    }
    const int height=(y+row+3)&~3;
    if(max(width,height)>8192)throw runtime_error("atlas too large");
    vector<uint8_t> rgb(width*height*3);
    for(const auto &q:quads) {
        int a=q.axis,U=(a+1)%3,V=(a+2)%3;
        const int o=(q.plane-q.positive)*stride[a]+q.u*stride[U]+q.v*stride[V];
        // One texel of edge bleed on every side enables linear sampling too.
        for(int j=-1;j<=q.h;j++) for(int i=-1;i<=q.w;i++){
            uint32_t c=color[o+clamp(i,0,q.w-1)*stride[U]+clamp(j,0,q.h-1)*stride[V]];
            int p=((q.ty+j)*width+q.tx+i)*3;
            rgb[p]=c;rgb[p+1]=c>>8;rgb[p+2]=c>>16;
        }
    }
    uint32_t header[4]={uint32_t(quads.size()),uint32_t(width),uint32_t(height),exposed};
    cout.write(reinterpret_cast<const char*>(header),sizeof(header));
    cout.write(reinterpret_cast<const char*>(quads.data()),quads.size()*sizeof(Rectangle));
    cout.write(reinterpret_cast<const char*>(rgb.data()),rgb.size());
    return cout?0:1;
} catch(const exception &e) {
    cerr<<e.what()<<endl;
    return 1;
}
