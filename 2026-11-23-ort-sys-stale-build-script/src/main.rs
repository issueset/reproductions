fn main() {
    println!("{:p}", ort_sys::OrtGetApiBase as *const ());
}
